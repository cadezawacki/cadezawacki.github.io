#!/usr/bin/env python3
"""Make the game's sound effects (sfx.json) into txt/widgets/keepers/sfx/<name>.mp3.

    python3 tools/keepers-sfx/make.py            (only the ones not made yet)
    python3 tools/keepers-sfx/make.py --check    (list what is made and what is not)

Each is generated once with ElevenLabs' sound generator (this spends credits: a file that is
there is never made again), then trimmed of the quiet before it, faded at the end, brought to
the same peak, and kept small (mono MP3). The key is never written here: the session's proxy
adds it to requests to api.elevenlabs.io.
"""
import json
import os
import subprocess
import sys
import tempfile
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'sfx'))
API = 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128'


def generate(text, seconds):
    body = json.dumps({'text': text, 'duration_seconds': max(0.5, min(22, seconds)), 'prompt_influence': 0.6}).encode()
    req = urllib.request.Request(API, data=body, method='POST', headers={'Content-Type': 'application/json', 'xi-api-key': 'proxy-injected'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    for line in out.splitlines():
        if 'max_volume:' in line:
            return float(line.split('max_volume:')[1].split('dB')[0])
    return 0.0


def finish(raw, dst):
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, 'in.mp3')
        with open(src, 'wb') as f:
            f.write(raw)
        trimmed = os.path.join(d, 'trim.wav')
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ac', '1', '-af',
                        'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.01', trimmed], check=True)
        gain = -3.0 - peak(trimmed)
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', trimmed], capture_output=True, text=True).stdout.strip() or 1)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', trimmed, '-af',
                        'volume=%.2fdB,afade=t=out:st=%.3f:d=0.04' % (gain, max(0, dur - 0.04)), '-ac', '1', '-b:a', '64k', dst], check=True)


def main(args):
    with open(os.path.join(HERE, 'sfx.json'), encoding='utf-8') as f:
        spec = {k: v for k, v in json.load(f).items() if not k.startswith('_')}
    os.makedirs(OUT, exist_ok=True)
    for name, s in spec.items():
        dst = os.path.join(OUT, name + '.mp3')
        if os.path.exists(dst):
            print('have  ', name)
            continue
        if '--check' in args:
            print('needs ', name)
            continue
        finish(generate(s['text'], s['s']), dst)
        print('made  ', name, os.path.getsize(dst), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1:])
