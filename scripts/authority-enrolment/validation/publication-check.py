"""Supplemental publisher evidence. No database, secrets, approvals or release actions.
Run on Linux with Python 3, curl and pdftotext. All destinations are fixed.
"""
import concurrent.futures, hashlib, html, json, re, shutil, subprocess
from datetime import datetime, timezone
from urllib.parse import urlsplit

SOURCES = [
 [
  "US-AL-KB",
  2,
  "https://www.alabamaachieves.org/wp-content/uploads/2022/02/PS_202224_AmendedAlabamaAttendanceManual2422_V1.0.pdf",
  [
   "attendance",
   "private tutor"
  ]
 ],
 [
  "US-AZ-KB",
  2,
  "https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm",
  [
   "15-802",
   "affidavit",
   "homeschool"
  ]
 ],
 [
  "US-CA-KB",
  2,
  "https://www.cde.ca.gov/SP/PS/schoolingathomefaq.asp",
  [
   "schooling at home",
   "private school"
  ]
 ],
 [
  "US-CA-ROUTE-KB",
  1,
  "https://www.cde.ca.gov/Sp/ps/affidavit.asp",
  [
   "private school affidavit",
   "filing"
  ]
 ],
 [
  "US-CO-KB",
  2,
  "https://www.cde.state.co.us/node/772",
  [
   "frequently asked questions",
   "home schooling"
  ]
 ],
 [
  "US-GA-KB",
  2,
  "https://gadoe.org/parent-family-resources/home-school/",
  [
   "home school",
   "declaration of intent"
  ]
 ],
 [
  "US-ID-ROUTE-KB",
  1,
  "https://legislature.idaho.gov/statutesrules/idstat/Title33/T33CH2/SECT33-202/",
  [
   "33-202",
   "attendance"
  ]
 ],
 [
  "US-IL-KB",
  2,
  "https://www.isbe.net/Documents/Illinois-Homeschooling.pdf",
  [
   "illinois homeschooling",
   "registration"
  ]
 ],
 [
  "US-LA-FILING-KB",
  1,
  "https://legis.la.gov/Legis/Law.aspx?d=80346",
  [
   "236.1",
   "home study programs"
  ]
 ],
 [
  "US-MO-KB",
  2,
  "https://revisor.mo.gov/main/OneSection.aspx?section=167.012",
  [
   "167.012",
   "home school"
  ]
 ],
 [
  "US-MO-ROUTE-KB",
  1,
  "https://revisor.mo.gov/main/OneSection.aspx?section=167.042",
  [
   "167.042",
   "written notification"
  ]
 ],
 [
  "US-MT-KB",
  2,
  "https://mca.legmt.gov/bills/2025/mca/title_0200/chapter_0050/part_0010/section_0090/0200-0050-0010-0090.html",
  [
   "20-5-109",
   "nonpublic"
  ]
 ],
 [
  "US-MT-ROUTE-KB",
  1,
  "https://mca.legmt.gov/bills/mca/title_0200/chapter_0010/part_0030/section_0010/0200-0010-0030-0010.html",
  [
   "20-1-301",
   "aggregate hours"
  ]
 ],
 [
  "US-NH-PRIVACY-KB",
  1,
  "https://gc.nh.gov/rsa/html/XV/193-A/193-A-4.htm",
  [
   "193-a:4",
   "home education"
  ]
 ],
 [
  "US-NH-REPEAL-KB",
  1,
  "https://gc.nh.gov/rsa/html/XV/193-A/193-A-6.htm",
  [
   "193-a:6",
   "repealed",
   "2026"
  ]
 ],
 [
  "US-OH-KB",
  2,
  "https://codes.ohio.gov/ohio-revised-code/section-3321.042",
  [
   "3321.042",
   "home education"
  ]
 ],
 [
  "US-RI-CODE-KB",
  1,
  "https://webserver.rilegislature.gov/statutes/title16/16-19/16-19-2.HTM",
  [
   "16-19-2",
   "home instruction"
  ]
 ],
 [
  "US-SD-KB",
  2,
  "https://sdlegislature.gov/api/Statutes/13-27.html?all=true",
  [
   "13-27-3",
   "alternative instruction"
  ]
 ],
 [
  "US-VT-KB",
  2,
  "https://legislature.vermont.gov/statutes/section/16/003/00166b",
  [
   "166b",
   "home study program"
  ]
 ],
 [
  "US-WI-HOMER-KB",
  1,
  "https://sms.dpi.wi.gov/HomeSchoolParent/",
  [
   "pi-1206",
   "2026-2027"
  ]
 ],
 [
  "US-WI-STATUTE-KB",
  1,
  "https://docs.legis.wisconsin.gov/statutes/statutes/118/165",
  [
   "118.165",
   "875 hours",
   "sequentially progressive"
  ]
 ],
 [
  "US-WV-ASSURANCE-KB",
  1,
  "https://code.wvlegislature.gov/pdf/18-8-1/",
  [
   "18-8-1",
   "home instruction"
  ]
 ],
 [
  "US-WV-KB",
  2,
  "https://code.wvlegislature.gov/18-8-1/",
  [
   "18-8-1",
   "home instruction"
  ]
 ]
]

def inspect(row):
    key, version, url, markers = row
    r = subprocess.run(['curl','-q','--proto','=https','--silent','--max-time','32',
        '--max-filesize','15000000','--user-agent',
        'MyLearna-Governance/1.0 (public education source monitoring)',
        '-w','\\n%{http_code}\\n%{redirect_url}',url],capture_output=True)
    output = [key,version,datetime.now(timezone.utc).isoformat()]
    if r.returncode:
        return output + ['transport',r.returncode]
    body,status,location=r.stdout.rsplit(b'\n',2)
    if status != b'200':
        # Report the destination host only. Never follow or approve a redirect.
        return output + ['http',status.decode(),urlsplit(location.decode()).hostname]
    pdf = body.startswith(b'%PDF-')
    if pdf != ('.pdf' in url.lower() or '/pdf/' in url.lower()):
        return output + ['unexpected format']
    if pdf:
        if b'%%EOF' not in body[-2048:] or not shutil.which('pdftotext'):
            return output + ['manual PDF review']
        parsed=subprocess.run(['pdftotext','-','-'],input=body,capture_output=True,timeout=20)
        if parsed.returncode:
            return output + ['invalid PDF']
        s=parsed.stdout.decode('utf8','replace')
    else:
        s=body.decode('utf8','replace')
        s=re.sub(r'<(script|style|noscript)\b[^>]*>.*?</\1>',' ',s,flags=re.I|re.S)
        s=html.unescape(re.sub(r'<[^>]*>',' ',s))
    text=' '.join(s.split())
    if len(text)<200 or re.search('captcha|access denied|page not found|just a moment|enable javascript to continue|verify you are human|request rejected',text[:800],re.I):
        return output + ['manual review']
    missing=[item for item in markers if item not in text.lower()]
    if missing:
        return output + ['missing markers',missing]
    return output + ['matched',len(body),hashlib.sha256(body).hexdigest(),hashlib.sha256(text.encode()).hexdigest()]

if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        for row in pool.map(inspect,SOURCES):
            print('PUBLICATION17 '+json.dumps(row),flush=True)

