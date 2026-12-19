"""Python Playwright + Edge, fresh browser context."""
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page(viewport={"width": 375, "height": 740})
    page.set_default_timeout(5000)
    page.route("https://**/*", lambda route: route.abort())
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    text, click, press = page.inner_text, page.click, page.keyboard.press
    for book in ("cet6", "sprint_cloze", "cet4", "high", "middle", "primary"):
        page.goto(url + "?book=" + book)
        page.wait_for_selector("#recallStart:enabled")
        if page.is_visible("#guideModal.open"):
            click("#guideModal .modal-close")
        click("#recallStart")
        assert page.evaluate("rcBar.max === new Set(ALL_CARDS.map(c=>c.w)).size")
        assert not text("#rcAnswer")
        press("Space")
        assert text("#rcAnswer")
        assert page.evaluate("recall.scrollWidth <= recall.clientWidth")
        if book == "cet6":
            page.evaluate("""() => {
              const words = [...new Set(ALL_CARDS.map(c=>c.w))];
              const cues = words.map(w => recallCue(w));
              if(words.length!==2308 || new Set(cues).size!==words.length) throw Error("cue coverage");
              for(const w of words) {
                const cue=recallCue(w);
                if(!cue || cue.length<10 || !/[一-龥]/.test(cue) || cue.includes("�") ||
                   cue===recallPhrases[w]) throw Error("invalid mnemonic: "+w);
              }
            }""")
            assert "弊端" in text("#rcAnswer") and "ease" in text("#rcCue")
            assert text("#rcPair") == "prevent disease"
            page.fill("#rcTwin", "disaster")
            assert "disaster" in text("#rcCompare")
            page.fill("#rcNote", "测试 note")
            press("Enter")
            press("Enter")
            assert text("#rcWord") == "capable"
            page.reload()
            click("#recallStart")
            assert text("#rcWord") == "capable"
            click("#rcHard")
            assert text("#rcWord") == "disease"
            click("#rcNext")
            assert page.input_value("#rcNote") == "测试 note"
            assert page.input_value("#rcTwin") == "disaster"
            click("#rcMiss")
            assert page.is_disabled("#rcNext")
            for seconds in (11, 32):
                page.evaluate("(s)=>{const now=Date.now(); Date.now=()=>now+s*1000}", seconds)
                page.wait_for_selector("#rcNext:enabled")
                click("#rcNext")
                click("#rcNext")
            assert text("#rcWord") == "错词复测完成"
            click("#rcAll")
            assert text("#rcWord") == "capable"
            assert page.is_checked("#rcSweep")
            click("#rcPrefs summary")
            page.select_option("#rcStyle", "initial")
            page.select_option("#rcPace", "0.5")
            click("#rcPrefs summary")
            click("#rcHint")
            assert "有＿" in text("#rcCue") and not text("#rcAnswer")
            press("Space")
            assert not page.is_visible("#rcSlow")
            press("Space")
            page.reload()
            click("#recallStart")
            assert page.input_value("#rcPace") == "0.5"
            assert page.input_value("#rcStyle") == "initial"
            click("#rcPrefs summary")
            page.select_option("#rcStyle","cue")
            click("#rcPrefs summary")
            assert page.evaluate("""() => {
              const r=JSON.parse(localStorage.getItem(getActiveStorageKey()+"_recall_v1"));
              return r.all.retry.capable.level==="help" && r.all.retry.capable.due===6;
            }""")
            assert "待巩固 2" in text("#rcStats")
            page.evaluate("""() => {
              const now = Date.now();
              Date.now = () => now + 60000;
              for(let i=0;i<6;i++){ rcNext.click(); rcNext.click(); }
            }""")
            assert "已测 8 / 2308" in text("#rcStats")
            click("#rcSweep")
            assert text("#rcWord") == "disease"
            click("#rcSweep")
            page.evaluate("""() => {
              const words = new Map();
              for (const c of ALL_CARDS) {
                if (!words.has(c.w)) words.set(c.w, []);
                words.get(c.w).push(c.zh);
              }
              for (const w of [...words.keys()].slice(8)) {
                const previous = Date.now();
                Date.now = () => previous + 3000;
                if (rcWord.textContent !== w || rcAnswer.textContent) throw Error(w);
                if (w==="alarm") {
                  rcHint.click();
                  if (rcCue.textContent!==recallCue(w) || rcAnswer.textContent) throw Error("hint leak");
                }
                rcNext.click();
                if (w === [...words.keys()][45] && !rcStats.textContent.includes("实测速度")) throw Error("clock");
                if(!rcCue.textContent || rcCue.textContent.includes("挑一个没想起")) throw Error(w);
                if (!words.get(w).every(zh=>rcAnswer.textContent.includes(zh))) throw Error(w);
                if (!rcPair.textContent.split(/[^a-z]+/i).includes(w)) throw Error(w);
                rcNext.click();
              }
            }""")
            assert "已测 2308 / 2308" in text("#rcStats")
            assert text("#rcWord") == "disease"
            press("Space")
            press("3")
            assert page.evaluate("""() => JSON.parse(localStorage.getItem(getActiveStorageKey()+"_recall_v1")).all.retry.disease.level === "slow" """)
        if book == "sprint_cloze":
            page.set_viewport_size({"width": 1280, "height": 850})
            page.evaluate("""() => {
              for (let i=0; i<200; i++) {
                if (!rcAnswer.textContent) rcNext.click();
                if (!recallCue(rcWord.textContent) || !rcAnswer.textContent) throw Error(rcWord.textContent);
                rcNext.click();
              }
            }""")
            assert text("#rcWord") == "全书已测完"
        press("Escape")
        assert not page.is_visible("#recall")
        if book == "cet6":
            page.evaluate("""() => {
              chkAutoSpeak.checked = false;
              chkBlind.checked = false;
              startLearnFromCards(ALL_CARDS.slice(0,1), "test");
            }""")
            assert page.is_visible("#learnCue")
            page.evaluate("""() => startLearnFromCards([ALL_CARDS.find(c=>c.w==="alarm")],"test")""")
            assert text("#learnCue") == page.evaluate('recallCue("alarm")')
            press("Space")
            assert not page.is_visible("#learnCue")
            press("Space")
            assert page.is_visible("#learnCue")
        print(book, "OK")
    assert not errors, errors
    browser.close()
