"""Check both export formats without using a real browser profile."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    page = b.new_page()
    page.set_default_timeout(6000)
    page.goto((Path(__file__).resolve().parents[1]/"exam-export.html").as_uri())
    assert page.is_disabled("#summary")
    page.evaluate("""() => {
        const f={paperId:'cet6_2025_12_1',submitted:true,answers:{1:'A',2:'A'},writingText:'private essay',aiReports:{memo:'private report'}};
        localStorage.setItem('cet6_exam_attempts_v1',JSON.stringify([f,{...f,submitted:false}]));
    }""")
    page.reload()
    for button in ["summary","full"]:
        if button=="full":
            page.click("details summary")
        with page.expect_download() as d:
            page.click("#"+button)
        data=json.loads(d.value.path().read_text(encoding="utf8"))
        assert len(data["attempts"])==1
        row=data["attempts"][0]
        assert "aiReports" not in row
        if button=="summary":
            assert row["sections"]["listening"]==dict(answered=2, correct=1, marked=0)
            assert "writingText" not in row and "answers" not in row
        else:
            assert row["writingText"]=="private essay"
    b.close()
    print("EXPORT_OK")
