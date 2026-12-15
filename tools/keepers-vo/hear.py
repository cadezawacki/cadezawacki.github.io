#!/usr/bin/env python3
"""Listen to a story's recorded takes and say which don't match their lines.

    python3 tools/keepers-vo/hear.py <story> <takes-dir> [--out report.json] [--only key,key]

Each take (<takes-dir>/<key>.mp3, .wav or .flac) is transcribed and set against the words of
its line. A take is worth a second listen when words are missing, when there
are words the line doesn't have (a direction read aloud, say), or when it runs
much faster or slower than speech does. Names and figures are spelled too many
ways to compare, so they are passed over.

Needs ffmpeg, node, and the faster-whisper package.
"""
import argparse, difflib, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
SOFT = re.compile(r"^(\d+|.*\d.*)$")
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
NUMBERISH = set(ONES + TENS + ["hundred", "thousand", "oh", "first", "second", "third", "fourth", "fifth", "nineteenth", "fourteenth", "fifteenth", "twentyfirst"])


def words(s):
    s = s.lower().replace("’", "'").replace("-", " ").replace("—", " ").replace("…", " ")
    s = re.sub(r"'s\b", "s", s)
    return [w for w in re.sub(r"[^a-z0-9' ]+", " ", s).replace("'", "").split() if w]


def names_of(lines):
    """Words that only ever appear capitalized mid-sentence: names, mostly."""
    cap, low = set(), set()
    for l in lines:
        for m in re.finditer(r"(?<![.!?…:“\"]\s)(?<!^)\b([A-Za-z][a-z]+)", l["said"]):
            (cap if m.group(1)[0].isupper() else low).add(m.group(1).lower())
    return {w for w in cap - low} | {w + "s" for w in cap - low}


_model = None


def transcribe(path):
    global _model
    import numpy as np
    from faster_whisper import WhisperModel
    if _model is None:
        _model = WhisperModel(os.environ.get("HEAR_MODEL", "small.en"), device="cpu", compute_type="int8", cpu_threads=2)
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
    audio = np.frombuffer(raw, dtype=np.float32)
    segs, _ = _model.transcribe(audio, beam_size=5, condition_on_previous_text=False)
    return " ".join(s.text.strip() for s in segs), len(audio) / 16000.0


def judge(line, heard, secs, names):
    ref, hyp = words(line["said"]), words(heard)
    soft = lambda w: w in names or bool(SOFT.match(w)) or w in NUMBERISH
    lost, extra, swapped = [], [], []
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(a=ref, b=hyp, autojunk=False).get_opcodes():
        r, h = ref[a0:a1], hyp[b0:b1]
        if op == "equal":
            continue
        if any(soft(w) for w in r):   # a name or a figure is in it: spelled however the listener likes
            if len(h) > len(r) + 3:
                extra.append(" ".join(h))
            continue
        if op == "delete":
            lost.append(" ".join(r))
        elif op == "insert":
            extra.append(" ".join(h))
        else:
            if "".join(r) == "".join(h):
                continue
            (swapped if abs(len(r) - len(h)) <= 1 else (lost if len(r) > len(h) else extra)).append(" ".join(r) + " → " + " ".join(h))
    n = max(1, len(ref))
    bad = sum(len(x.split(" → ")[0].split()) for x in lost) + sum(len(x.split(" → ")[-1].split()) for x in extra) + len(swapped)
    rate = len(line["said"]) / secs if secs else 0
    why = []
    if lost: why.append("missing: " + "; ".join(lost))
    if extra: why.append("added: " + "; ".join(extra))
    if swapped: why.append("heard differently: " + "; ".join(swapped))
    if secs and (rate > 24 or (rate < 5 and len(ref) > 6)): why.append("pace: %.1f characters a second" % rate)
    return {"key": line["key"], "who": line["who"], "seconds": round(secs, 2), "score": round(bad / n, 3), "why": why, "heard": heard}


def work(args):
    line, path = args
    heard, secs = transcribe(path)
    return line["key"], heard, secs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("story"); ap.add_argument("takes")
    ap.add_argument("--out"); ap.add_argument("--only"); ap.add_argument("--jobs", type=int, default=max(1, (os.cpu_count() or 2) // 2))
    a = ap.parse_args()
    # the scripted lines (a script still missing some lines lists those it has)
    lines = json.loads(subprocess.run(["node", os.path.join(HERE, "script.js"), a.story, "--json"], capture_output=True, text=True).stdout)
    names = names_of(lines)
    only = set(a.only.split(",")) if a.only else None
    take = lambda k: next((p for p in (os.path.join(a.takes, k + e) for e in (".mp3", ".wav", ".flac")) if os.path.exists(p)), os.path.join(a.takes, k + ".mp3"))
    todo = [(l, take(l["key"])) for l in lines if (not only or l["key"] in only)]
    todo = [(l, p) for l, p in todo if os.path.exists(p)]
    by = {l["key"]: l for l, _ in todo}
    out = []
    with ProcessPoolExecutor(a.jobs) as ex:
        for key, heard, secs in ex.map(work, todo, chunksize=4):
            out.append(judge(by[key], heard, secs, names))
    out.sort(key=lambda r: -r["score"])
    flagged = [r for r in out if r["why"]]
    for r in flagged:
        print("%s %-8s %5.1fs  %s" % (r["key"], r["who"], r["seconds"], " | ".join(r["why"])))
    print("%d takes heard, %d worth a second listen, %.1f minutes in all" % (len(out), len(flagged), sum(r["seconds"] for r in out) / 60))
    if a.out:
        json.dump(out, open(a.out, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
