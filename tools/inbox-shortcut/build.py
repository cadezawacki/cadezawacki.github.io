#!/usr/bin/env python3
"""The shortcut "Save to Inbox" for the iPhone's share menu (txt/widgets/inbox/Save to Inbox.shortcut).

  python3 tools/inbox-shortcut/build.py <folder>         write the unsigned file there
  python3 tools/inbox-shortcut/build.py --check <file>   is a signed file this shortcut, nothing added or
                                                         left out? (needs: pip install lzfse)

An iPhone only takes signed files, and signing needs a Mac: `shortcuts sign --mode anyone` or a signing
service such as https://sign.shortcuty.app. So there is ONE file for everybody, with nothing of anybody
in it: the address of the queue is asked for once, while the shortcut is being added (the page
txt/widgets/inbox/phone.html copies it), and stays on the iPhone. The names of the categories are read
from next to the queue at each share. The signature runs out after about a year; that only matters for
adding the shortcut anew: build, sign, --check, replace the file.

What it does, with A = the address:
  GET A_c.json  -> { "c": ["CODE", ..., "Unsorted", "+ New category"] }   (txt.html: _clipCatsPut)
  a list of these to choose from; the last one asks for a name
  POST A.json   <- { "u": what was shared, "l": the link in it, "t": its title, "c": the category }
"""
import plistlib, sys, uuid
from pathlib import Path

NAME = 'Save to Inbox'
NEW = '+ New category'          # the last row of the list, as txt.html writes it


def uid(what):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'save-to-inbox/' + what)).upper()


# ---- values: the output of an action, a variable, what was shared; bare or inside a text
def out(action, name):
    return {'Type': 'ActionOutput', 'OutputUUID': uid(action), 'OutputName': name}


def var(name):
    return {'Type': 'Variable', 'VariableName': name}


SHARED = {'Type': 'ExtensionInput'}


def ref(value):
    return {'Value': value, 'WFSerializationType': 'WFTextTokenAttachment'}


def text(*parts):
    s, at = '', {}
    for p in parts:
        if isinstance(p, str):
            s += p
        else:
            at['{%d, 1}' % len(s)] = p
            s += '\ufffc'
    return {'Value': {'string': s, 'attachmentsByRange': at}, 'WFSerializationType': 'WFTextTokenString'}


def json_body(**fields):
    items = [{'WFItemType': 0, 'WFKey': text(k), 'WFValue': text(v)} for k, v in fields.items()]
    return {'Value': {'WFDictionaryFieldValueItems': items}, 'WFSerializationType': 'WFDictionaryFieldValue'}


def action(kind, **params):
    return {'WFWorkflowActionIdentifier': 'is.workflow.actions.' + kind, 'WFWorkflowActionParameters': params}


def shortcut():
    address, chosen = out('address', 'Text'), out('choose', 'Chosen Item')
    group = uid('if')
    actions = [
        action('gettext', UUID=uid('address'), WFTextActionText=''),                       # 0: the answer goes in here
        action('downloadurl', UUID=uid('categories'), WFURL=text(address, '_c.json'), WFHTTPMethod='GET'),
        action('getvalueforkey', UUID=uid('names'), WFInput=ref(out('categories', 'Contents of URL')),
               WFGetDictionaryValueType='Value', WFDictionaryKey='c'),
        action('choosefromlist', UUID=uid('choose'), WFInput=ref(out('names', 'Dictionary Value')),
               WFChooseFromListActionPrompt='Save to'),
        action('setvariable', WFVariableName='Category', WFInput=ref(chosen)),
        action('conditional', GroupingIdentifier=group, WFControlFlowMode=0, WFCondition=4,
               WFConditionalActionString=NEW, WFInput={'Type': 'Variable', 'Variable': ref(chosen)}),
        action('ask', UUID=uid('ask'), WFAskActionPrompt='Name the new category', WFInputType='Text'),
        action('setvariable', WFVariableName='Category', WFInput=ref(out('ask', 'Provided Input'))),
        action('conditional', UUID=uid('endif'), GroupingIdentifier=group, WFControlFlowMode=2),
        action('detect.link', UUID=uid('link'), WFInput=text(SHARED)),
        action('getitemname', UUID=uid('title'), WFInput=ref(SHARED), GetWebPageTitle=True),
        action('downloadurl', UUID=uid('save'), WFURL=text(address, '.json'), WFHTTPMethod='POST', Advanced=True,
               ShowHeaders=True, WFHTTPBodyType='JSON',
               WFJSONValues=json_body(u=SHARED, l=out('link', 'URLs'), t=out('title', 'Name'), c=var('Category'))),
        action('notification', WFNotificationActionTitle=NAME, WFNotificationActionBody=text('Saved to ', var('Category')),
               WFNotificationActionSound=False),
    ]
    return {
        'WFWorkflowActions': actions,
        'WFWorkflowClientVersion': '2607.0.2',
        'WFWorkflowMinimumClientVersion': 900,
        'WFWorkflowMinimumClientVersionString': '900',
        'WFWorkflowIcon': {'WFWorkflowIconStartColor': 1440408063, 'WFWorkflowIconGlyphNumber': 59670},   # cyan, a bookmark
        'WFWorkflowTypes': ['ActionExtension'],                                             # the share sheet
        'WFQuickActionSurfaces': [],
        'WFWorkflowInputContentItemClasses': [
            'WFSafariWebPageContentItem', 'WFURLContentItem', 'WFArticleContentItem', 'WFAppStoreAppContentItem',
            'WFiTunesProductContentItem', 'WFDCMapsLinkContentItem', 'WFRichTextContentItem', 'WFStringContentItem'],
        'WFWorkflowOutputContentItemClasses': [],
        'WFWorkflowHasShortcutInputVariables': True,
        'WFWorkflowHasOutputFallback': False,
        'WFWorkflowNoInputBehavior': {'Name': 'WFWorkflowNoInputBehaviorGetClipboard', 'Parameters': {}},
        'WFWorkflowImportQuestions': [
            {'ActionIndex': 0, 'Category': 'Parameter', 'ParameterKey': 'WFTextActionText', 'DefaultValue': '',
             'Text': 'Paste the address of your inbox here.'}],
    }


# ---- a signed file: "AEA1", the signature and its certificates, then an Apple Archive in LZFSE blocks
def unpack(data):
    import lzfse
    if data[:4] != b'AEA1':
        raise SystemExit('not a signed file (it starts with %r)' % data[:4])
    found, at = b'', 0
    while True:
        starts = [i for i in (data.find(m, at) for m in (b'bvx2', b'bvxn', b'bvx1', b'bvx-')) if i >= 0]
        if not starts:
            break
        start = min(starts)
        end = data.find(b'bvx$', start)
        if end < 0:
            break
        try:
            found += lzfse.decompress(data[start:end + 4])
        except Exception:
            at = start + 4
            continue
        at = end + 4
    found = found or data                                   # (small archives may be stored as they are)
    i = found.find(b'bplist00')
    if i < 0:
        i = found.find(b'<?xml')
    if i < 0:
        raise SystemExit('no shortcut found inside')
    return plistlib.loads(found[i:]) if found[i:i + 5] == b'<?xml' else loads_binary(found[i:])


def loads_binary(b):
    """A binary property list followed by something else: its trailer says where it ends."""
    try:
        return plistlib.loads(b)
    except Exception:
        for end in range(len(b), 40, -1):                   # the 32 bytes at its end: 6 zeros, sizes, counts, offsets
            t = b[end - 32:end]
            if t[:5] == b'\0' * 5 and int.from_bytes(t[24:32], 'big') < end - 32 and int.from_bytes(t[16:24], 'big') < int.from_bytes(t[8:16], 'big'):
                try:
                    return plistlib.loads(b[:end])
                except Exception:
                    pass
        raise SystemExit('the shortcut inside can\'t be read')


def check(file):
    got, want = unpack(Path(file).read_bytes()), shortcut()
    own = {'WFWorkflowClientVersion'}                      # the Mac that signs writes its own there
    bad = [k for k in sorted((set(got) | set(want)) - own) if got.get(k) != want.get(k)]
    for k in bad:
        print('different:', k, '\n  signed :', repr(got.get(k))[:600], '\n  built  :', repr(want.get(k))[:600])
    print('%d actions, %s' % (len(got['WFWorkflowActions']), 'not the same as built' if bad else 'exactly what build.py makes'))
    return 1 if bad else 0


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--check':
        sys.exit(check(sys.argv[2]))
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    to = Path(sys.argv[1]) / (NAME + '.shortcut')
    to.write_bytes(plistlib.dumps(shortcut(), fmt=plistlib.FMT_BINARY))
    print(to, to.stat().st_size, 'bytes')
