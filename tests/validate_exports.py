"""Run after the browser tool checks. Uses Python only for QA."""
from pathlib import Path
import json,io,wave,csv,zipfile
from PIL import Image,ImageSequence
import fitz
from pptx import Presentation
from docx import Document
from openpyxl import load_workbook
from collections import Counter
root=Path(__file__).parent
count=Counter()
for f in sorted((root/'results').glob('*')):
    ext=f.suffix[1:]
    assert f.stat().st_size>0, f
    if ext in ('png','jpeg','webp','gif'):
        with Image.open(f) as img:
            if ext=='gif':assert img.n_frames>=3
            for frame in ImageSequence.Iterator(img):
                frame.load()
                assert frame.width>10 and frame.height>10
            if f.name.startswith('100-'):assert img.size==(3840,2160)
            if f.name.startswith('89-'):assert img.size==(1200,1800)
            if f.name.startswith('111-'):assert img.width==480
    elif ext=='wav':
        with wave.open(str(f)) as a:
            assert a.getnframes()>1200 and a.getframerate()>=8000 and a.getnchannels()==1
            data=a.readframes(a.getnframes())
            assert len(data)==a.getnframes()*2 and any(data)
    elif ext=='pdf':
        with fitz.open(f) as doc:
            assert len(doc)>0
            for page in doc:
                pix=page.get_pixmap()
                assert min(pix.samples)<236
                if f.name.startswith('13-') and page.number == 0:
                    # Exclude the title and require more ink than punctuation alone.
                    area = page.get_pixmap(clip=fitz.Rect(30, 85, 570, 760), colorspace=fitz.csGRAY)
                    assert sum(v < 210 for v in area.samples) > 150, 'Missing Hindi text in PDF'
    elif ext=='pptx':
        prs=Presentation(f)
        assert len(prs.slides)>=2
        for slide in prs.slides:
            assert any(x.has_text_frame and x.text for x in slide.shapes)
    elif ext=='docx':
        assert len(Document(f).paragraphs)>1
    elif ext=='xlsx':
        assert any('Paris' in str(cell.value) for row in load_workbook(f).active.rows for cell in row)
    elif ext=='zip':
        with zipfile.ZipFile(f) as z:
            assert len(z.namelist())==2
            for path in z.namelist():Image.open(io.BytesIO(z.read(path))).verify()
    elif ext=='json':assert json.loads(f.read_text())
    elif ext=='csv':assert len(list(csv.reader(f.open())))==2
    elif ext=='srt':assert f.read_text().count('-->')==2
    elif ext=='html':assert '<script' not in f.read_text().lower()
    else:assert f.read_text().strip()
    count[ext]+=1
assert sum(count.values()) == 71, 'Run the complete dashboard test suite to produce 71 exports'
print('Export checks passed',sum(count.values()),dict(count))
