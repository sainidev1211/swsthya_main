"""Fit a non-diagnostic lexical retrieval model from the official archived MeSH XML.
No records or personal data enter training; only public preferred-concept vocabulary.
Usage: python scripts/train-mesh.py /path/to/desc2026.gz 2026
"""
import sys, gzip, xml.etree.ElementTree as ET, re, unicodedata, collections, math, json, hashlib, pathlib
src=pathlib.Path(sys.argv[1]); version=sys.argv[2]
source_url=f"https://nlmpubs.nlm.nih.gov/projects/mesh/{version}/xmlmesh/desc{version}.gz"
def norm(t):
    return ' '.join(re.findall(r'[^\W_]+',unicodedata.normalize('NFKC',t).lower(),flags=re.UNICODE))
docs=[]; counts=collections.Counter()
with gzip.open(src,'rb') as stream:
    root=None
    for event,elt in ET.iterparse(stream,events=('start','end')):
        if root is None:root=elt
        if event!='end' or elt.tag!='DescriptorRecord':continue
        ui=elt.findtext('DescriptorUI');name=elt.findtext('DescriptorName/String')
        trees=[x.text or '' for x in elt.findall('TreeNumberList/TreeNumber')]
        if not ui or not name or not any(t[:1] in 'ACDEFG' for t in trees):
            root.clear();continue
        concepts=elt.findall('ConceptList/Concept')
        pref=next((x for x in concepts if x.get('PreferredConceptYN')=='Y'),None)
        alias={norm(name)}
        if pref is not None:
            alias|={norm(x.text or '') for x in pref.findall('TermList/Term/String')}
        alias={a for a in alias if 3<=len(a)<=100 and len(a.split())<=8}
        if not alias:root.clear();continue
        # Only the preferred descriptor's equivalent terms; never related/associated diagnoses.
        docs.append([ui,name,sorted(alias)])
        counts.update({w for a in alias for w in a.split() if len(w)>1})
        root.clear()
n=len(docs); assert n>10000, f"Unexpectedly small descriptor set: {n}"
idf={k:round(math.log((1+n)/(1+c))+1,3) for k,c in counts.items()}
payload={'source':'U.S. National Library of Medicine, Medical Subject Headings (MeSH)','version':version,
         'sourceUrl':source_url,'sourceSha256':hashlib.file_digest(src.open('rb'),'sha256').hexdigest(),'descriptors':docs,'idf':idf,
         'algorithm':'Preferred-concept synonym index + descriptor-corpus inverse-document-frequency lexical retrieval',
         'limitations':'Document retrieval only, not diagnosis, treatment, drug safety or clinical decision-making. NLM does not endorse this product.'}
out=pathlib.Path(__file__).resolve().parents[1]/'server/model/mesh-retrieval.json.gz'
with gzip.GzipFile(str(out),'wb',mtime=0) as f:f.write(json.dumps(payload,separators=(',',':'),ensure_ascii=False).encode())
print(json.dumps({'descriptors':n,'synonyms':sum(len(x[2]) for x in docs),'idfVocabulary':len(idf),'sourceSha256':payload['sourceSha256'],'modelBytes':out.stat().st_size,'version':version}))
