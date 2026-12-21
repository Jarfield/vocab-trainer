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
    for book in ("cet6", "cet4", "high", "middle", "primary"):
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
            assert "弊端" in text("#rcAnswer")
            assert page.locator("#rcLong, #learnCue, #rcStyle option[value=cue]").count() == 0
            click("#rcMore summary")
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
            page.evaluate("""() => {
              const key=getActiveStorageKey()+"_recall_v1";
              const r=JSON.parse(localStorage.getItem(key));
              r.style="cue";
              localStorage.setItem(key, JSON.stringify(r));
            }""")
            page.reload()
            click("#recallStart")
            assert page.input_value("#rcStyle") == "mix"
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
                  if (rcCue.querySelector("strong")?.textContent!==w || rcAnswer.textContent) throw Error("hint leak");
                }
                rcNext.click();
                if (w === [...words.keys()][45] && !rcStats.textContent.includes("实测速度")) throw Error("clock");
                if(rcCue.textContent || rcMore.open) throw Error(w);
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
        if book == "primary":
            page.set_viewport_size({"width": 1280, "height": 850})
            page.evaluate("""() => {
              for (let i=0; i<847; i++) {
                if (!rcAnswer.textContent) rcNext.click();
                if (!rcAnswer.textContent) throw Error(rcWord.textContent);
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
            assert not page.is_visible("#learnMore")
            assert text("#meaningHint strong") == "disease"
            assert not page.is_visible("#meaningZh")
            press("Enter")
            assert not page.is_visible("#meaningHint strong")
            press("Enter")
            assert text("#meaningHint strong") == "disease"
            press("Space")
            assert text("#meaningZh") == "病"
            click("#learnMore summary")
            assert text("#learnFull") == page.evaluate("ALL_CARDS[0].zh")
            press("Space")
            assert not page.is_visible("#learnMore")
            assert not page.is_visible("#meaningHint strong")
            press("Enter")
            assert text("#meaningHint strong") == "disease"
            assert not page.is_visible("#meaningZh")
            press("Space")
            assert page.evaluate("learnQueue.length===2 && learnTotalPassed===0")
            press("Space")
            assert not page.is_visible("#learnMore")
            assert not page.is_visible("#meaningHint strong")
            press("Space")
            press("Space")
            page.wait_for_function("learnStage==='done'")
            page.evaluate("""() => {
              const seen = new Set();
              for (const card of ALL_CARDS) {
                const {line, answer:mark, showOriginal} = learnPrompt(card);
                if (!line || line.split("@").length!==2 || seen.has(line) ||
                  (line.match(/[一-龥]/g)||[]).length>12) throw Error(card.w+card.id);
                seen.add(line);
                const tail = line.split("@")[1];
                const repeated = card.zh.split(/[，、；]/).some(meaning =>
                  meaning.length >= 2 && tail.startsWith(meaning.slice(0, 2)));
                if (repeated || (card.w === "jerk" && /@[拽抖拉扯推扭]/.test(line)))
                  throw Error("Repeated gloss: " + card.w + card.id + line);
                renderMixedLine(meaningHint,card.w,line);
                if (meaningHint.textContent!==line.replace("@",card.w)) throw Error(card.w);
                if (!mark) throw Error("Answer "+card.id);
                learnRevealed = true;
                renderLearnMeaning(card, {});
                const extra = !!showOriginal && mark !== card.zh;
                const expected = mark + (extra ? "（"+card.zh+"）" : "");
                if (meaningZh.textContent !== expected || !!meaningZh.querySelector("small") !== extra)
                  throw Error("Gloss "+card.id);
                learnRevealed = false;
                renderLearnMeaning(card, {});
                if (meaningZh.textContent || learnFull.textContent) throw Error("Leak "+card.id);
              }
              if (seen.size!==4195) throw Error("coverage");
              startLearnFromCards(ALL_CARDS.filter(c=>c.w==="charge"),"test");
            }""")
            for sense_id, meaning in [(454, "收"), (2582, "起诉"), (3825, "充电")]:
                assert page.evaluate("learnQueue[learnPos].card.id") == sense_id
                expected = page.evaluate("id => window.learnPrompts[id].line.replace('@','charge')", sense_id)
                assert text("#meaningHint") == expected
                assert text("#meaningHint strong") == "charge"
                assert not page.is_visible("#meaningZh")
                click("#btnLearnSpace")
                assert page.is_visible("#meaningZh")
                assert text("#meaningZh").startswith(meaning)
                click("#btnLearnSpace")
            assert not page.is_visible("#meaningHint strong")
            click("#recallStart")
            click("#rcPrefs summary")
            page.select_option("#rcStyle","mix")
            click("#rcPrefs summary")
            click("#rcHint")
            assert text("#rcCue strong") == text("#rcWord")
            assert not text("#rcAnswer")
        print(book, "OK")
    # Stay on one page so overlapping sense IDs and stale book state are exercised.
    for book in ("cet6", "high", "middle", "primary", "cet4", "cet6"):
        page.evaluate("book => switchBook(book)", book)
        assert page.evaluate("activeBook") == book
        assert page.evaluate("ALL_CARDS === window.VOCAB_BOOKS[activeBook]")
        page.evaluate("""() => {
            chkAutoSpeak.checked = chkBlind.checked = false;
            const card = activeBook === 'cet6' ? CARD_MAP[2827] : ALL_CARDS[0];
            startLearnFromCards([card], 'switch');
        }""")
        if book == "cet6":
            assert text("#meaningHint strong") == "heritage"
            assert not page.is_visible("#meaningZh")
            click("#btnLearnSpace")
            assert text("#meaningZh") == "传家宝（继承物）"
        else:
            has_prompts = page.evaluate("Boolean(window.LEARN_PROMPTS_BY_BOOK?.[activeBook])")
            if has_prompts:
                assert page.evaluate("ALL_CARDS.every(c => Boolean(learnPrompt(c)?.line))")
                assert page.evaluate("Boolean(document.querySelector('#meaningHint strong'))")
                assert not page.is_visible("#meaningZh")
                click("#btnLearnSpace")
                assert page.is_visible("#meaningZh")
            else:
                assert page.evaluate("ALL_CARDS.every(c => !learnPrompt(c))")
                assert not page.is_visible("#meaningHint strong")
                assert text("#meaningZh") == page.evaluate("ALL_CARDS[0].zh")
        click("#recallStart")
        assert page.evaluate("rcBar.max === new Set(ALL_CARDS.map(c=>c.w)).size")
        click("#rcClose")
    print("switch OK")
    assert not errors, errors
    browser.close()
