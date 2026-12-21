"""Run from the repository root after npm ci and installing the browser test tools."""
import os
import socket
import subprocess
import tempfile
import time
from contextlib import ExitStack
from pathlib import Path
from urllib.request import urlopen

import cv2
import psutil
from playwright.sync_api import expect, sync_playwright


def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def start(stack, args, env, url):
    process = subprocess.Popen(args, env=env)
    def stop():
        if process.poll() is None:
            children = psutil.Process(process.pid).children(recursive=True)
            process.terminate()
            for child in reversed(children):
                try:
                    child.kill()
                except psutil.NoSuchProcess:
                    pass
            psutil.wait_procs(children, timeout=5)
            process.wait(timeout=15)
    stack.callback(stop)
    for _ in range(120):
        if process.poll() is not None:
            raise RuntimeError(f"Server exited with {process.returncode}")
        try:
            with urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError(f"Server did not start at {url}")


def verify(browser, origin, temp):
    page = browser.new_page(reduced_motion="reduce")
    page.goto(origin)
    page.get_by_role("button",name="安全详情").click()
    expect(page.get_by_role("heading",name="安全详情")).to_be_visible()
    page.get_by_role("button",name="关闭",exact=True).click()
    expect(page.locator(".privacy")).to_have_count(0)
    legacy_payload = {"isPublic": False, "hasPassword": False,
                      "content": '{"title":"旧信","body":"默认款式兼容"}'}
    legacy_url = origin + "/api/letters/123456789B/seal"
    assert page.request.post(legacy_url, data=legacy_payload).json()["envelopeDesign"] == "vermilion"
    invalid = {**legacy_payload, "envelopeDesign": "unknown"}
    assert page.request.post(origin + "/api/letters/123456789C/seal", data=invalid).status == 400
    legacy = {"letterCode": "123456789A", "status": "draft", "isEncrypted": True,
              "isPublic": False, "body": "旧版加密草稿", "recipient": "", "signature": "",
              "date": "", "updatedAt": "2026-01-01T00:00:00Z"}
    page.evaluate("""draft => {
        localStorage.setItem('letter:drafts:v1', JSON.stringify({[draft.letterCode]:draft}))
        localStorage.setItem('letter:active-code:v1', draft.letterCode)
    }""", legacy)
    page.goto(origin + "/write")
    def open_editor():
        page.get_by_role("button", name="编辑正文").click()
    def close_editor():
        page.get_by_role("button", name="完成编辑").click()
    open_editor()
    expect(page.get_by_label("信件正文")).to_have_value(legacy["body"])
    assert legacy["body"] not in page.evaluate("JSON.stringify(localStorage)")
    page.reload()
    open_editor()
    expect(page.get_by_label("信件正文")).to_have_value("")
    page.get_by_label("信件正文").fill("刷新恢复")
    close_editor()
    page.get_by_role("button", name="暂存离开").click()
    page.get_by_role("button", name="继续编辑").click()
    page.reload()
    open_editor()
    expect(page.get_by_label("信件正文")).to_have_value("刷新恢复")
    close_editor()
    for encrypted in (False, True):
        page.goto(origin + "/write")
        if encrypted:
            page.get_by_role("group",name="信封语言").get_by_role("radio",name="English").check()
        page.get_by_role("button",name="调衬色").click()
        tint = page.get_by_role("dialog",name="工作台衬色")
        tint.get_by_label("衬色 RGB").fill("#514657")
        tint.get_by_label("衬色 RGB").press("Enter")
        tint.get_by_role("button",name="应用衬色").click()
        expect(page.locator(".proof")).to_have_css("background-color", "rgb(81, 70, 87)")
        page.get_by_role("button",name="中文字体：宋体").click()
        page.get_by_role("dialog",name="中文字体").get_by_role("button",name="楷体",exact=True).click()
        page.get_by_role("button",name="英文字体：Georgia").click()
        page.get_by_role("dialog",name="英文字体").get_by_role("button",name="Courier",exact=True).click()
        page.get_by_role("group",name="正文格式").get_by_role("radio",name="Markdown").check()
        page.set_viewport_size({"width":390 if encrypted else 1440,"height":900})
        open_editor()
        body = "  **江上来信**\n\n\n  见字如面"
        page.get_by_label("信件正文").fill(body)
        preview = page.get_by_role("region", name="实时预览", include_hidden=True)
        if encrypted:
            button = page.locator(".floating")
            rect = button.bounding_box()
            x, y = rect["x"] + 16, rect["y"] + 16
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x-100, y-100, steps=5)
            page.mouse.up()
            expect(button).to_have_attribute("aria-pressed", "false")
            assert button.bounding_box()["x"] < rect["x"] - 75
            button.click()
            expect(page.get_by_label("信件正文")).to_be_hidden()
            expect(preview.locator("strong")).to_have_text("江上来信")
            button.click()
            expect(page.get_by_label("信件正文")).to_be_visible()
        else:
            expect(preview).to_be_visible()
            expect(page.get_by_label("信件正文")).to_be_visible()
        close_editor()
        page.get_by_placeholder("署名", exact=True).fill("落款测试")
        page.wait_for_function("text => Object.keys(localStorage).some(k => k.startsWith('letter:draft:v2:') && JSON.parse(localStorage[k]).body === text)", arg=body)
        page.locator(".switch").nth(0).click()
        if encrypted:
            page.locator(".switch").nth(1).click()
            key_field = page.locator("#encryption-key")
            generated_key = key_field.input_value()
            assert len(generated_key) == 24 and key_field.get_attribute("readonly") is not None
            page.get_by_role("button", name="暂存离开").click()
            page.get_by_role("button", name="继续编辑").click()
            expect(key_field).to_have_value(generated_key)
            assert generated_key not in page.evaluate("JSON.stringify(localStorage)")
            assert body not in page.evaluate("JSON.stringify(localStorage)")
            def lose_response(route):
                assert route.fetch().ok
                route.abort()
            page.route("**/seal", lose_response, times=1)
        page.locator(".dock__seal").click()
        designer = page.get_by_role("dialog")
        expect(designer).to_be_visible()
        expect(designer.locator(".designer__options").get_by_role("radio")).to_have_count(6)
        design = "garnet" if encrypted else "herbarium"
        designer.locator('input[value="' + design + '"]').check()
        # Native dialog traps focus and Escape returns to the editor.
        page.keyboard.press("Escape")
        expect(designer).to_have_count(0)
        page.locator(".dock__seal").click()
        designer.locator('input[value="' + design + '"]').check()
        for width in (390, 1440):
            page.set_viewport_size({"width": width, "height": 960})
            assert designer.evaluate("el => el.scrollWidth <= el.clientWidth")
        chosen_finish = "gilt" if encrypted else "lace"
        designer.get_by_role("group",name="封缄工艺").get_by_role("radio",name="鎏金角花" if encrypted else "青铜蕾丝").check()
        designer.get_by_role("group",name="花纹",exact=True).get_by_role("radio",name="折枝梅影").check()
        designer.get_by_role("group",name="泥印图案").get_by_role("radio",name="麦穗").check()
        designer.get_by_label("泥印颜色 RGB").fill("#4c5169")
        designer.get_by_label("泥印颜色 RGB").press("Enter")
        designer.get_by_label("泥印颜色不透明度").evaluate("el => { el.value = '200'; el.dispatchEvent(new Event('input')); }")
        designer.get_by_role("button", name="确认款式并封缄").click()
        if encrypted:
            expect(page.get_by_role("alert")).to_contain_text("尚未确认")
            for text in [body, generated_key, "落款测试"]:
                assert text not in page.evaluate("JSON.stringify(sessionStorage)")
            page.reload()
            page.get_by_role("button", name="重试并确认封缄").click()
        page.wait_for_url("**/inbox/**")
        saved = page.request.get(page.url.replace("/inbox/", "/api/letters/")).json()
        expected_decoration = {"motif":"plum","seal":"wheat","waxColor":"#4c5169c8"}
        if encrypted: expected_decoration["language"] = "en"
        assert saved["decoration"] == expected_decoration
        assert saved["finish"] == chosen_finish
        assert saved["envelopeDesign"] == design
        changed = {"content": saved["content"], "isPublic": True, "hasPassword": encrypted,
                   "envelopeDesign": "garnet"}
        assert page.request.post(page.url.replace("/inbox/", "/api/letters/") + "/seal", data=changed).status == 409
        expected_paper = "rgb(86, 46, 60)" if encrypted else "rgb(231, 236, 223)"
        assert page.locator(".stage__envelope").evaluate("el => getComputedStyle(el).getPropertyValue('--bg-paper').trim()") == ("#562e3c" if encrypted else "#e7ecdf")
        expect(page.get_by_role("link", name="回到首页")).to_be_hidden()
        page.get_by_role("button", name="信封选项").click()
        expect(page.get_by_role("link", name="公共信箱")).to_be_visible()
        expect(page.get_by_role("button",name="保存信纸")).to_be_disabled()
        page.get_by_role("button", name="导出二维码明信片").click()
        quote_dialog = page.get_by_role("dialog",name="明信片题字")
        expect(quote_dialog).to_be_visible()
        if encrypted:
            quote_dialog.get_by_label("选择诗句").select_option("-1")
            quote_dialog.get_by_label("题字").fill("但愿人长久，千里共婵娟。" * 7)
        with page.expect_download() as dl:
            quote_dialog.get_by_role("button",name="保存明信片 PNG").click()
        image = str(Path(temp) / "share.png")
        dl.value.save_as(image)
        postcard = cv2.imread(image)
        scanner = cv2.QRCodeDetector()
        url = scanner.detectAndDecode(postcard)[0] or scanner.detectAndDecode(postcard[140:497, 660:1020])[0]
        assert url == page.url
        reader = browser.new_page(reduced_motion="reduce")
        reader.goto(url)
        if encrypted:
            expect(reader.locator("#inbox-key")).to_be_hidden()
            reader.get_by_role("button", name="输入密钥拆信").click()
            reader.locator("#inbox-key").fill("wrong")
            reader.locator(".key-form button[type=submit]").click()
            expect(reader.locator("#inbox-key-error")).to_contain_text("密钥不正确")
            reader.locator("#inbox-key").fill(generated_key)
            reader.locator(".key-form button[type=submit]").click()
        else:
            reader.get_by_role("button", name="拆封阅读").click()
        expect(reader.locator(".markdown-body strong")).to_have_text("江上来信")
        expect(reader.locator(".letter")).to_have_css("background-color", expected_paper)
        box = reader.locator(".letter.paper-card").bounding_box()
        viewport_height = reader.evaluate("innerHeight")
        assert abs(box["y"] + box["height"]/2 - viewport_height/2) < 3
        assert reader.locator(".markdown-body .letter-gap").count() == 1
        assert reader.locator(".markdown-body p").first.text_content().startswith("\u00a0\u00a0")
        text_color = reader.locator(".markdown-body strong").evaluate("el => getComputedStyle(el).color")
        assert text_color == ("rgb(246, 234, 210)" if encrypted else "rgb(45, 70, 58)")
        assert "KaiTi" in reader.locator(".markdown-body").evaluate("el => getComputedStyle(el).fontFamily")
        reader.get_by_role("button",name="信封选项").click()
        with reader.expect_download() as txt:
            reader.get_by_role("button",name="保存信文").click()
        assert Path(txt.value.path()).read_text(encoding="utf-8-sig") == body
        with reader.expect_download(timeout=30_000) as png:
            reader.get_by_role("button", name="保存信纸").click()
        pixels = cv2.imread(str(png.value.path()), cv2.IMREAD_UNCHANGED)
        if pixels.shape[2] == 4: assert pixels[:,:,3].min() == 255
        rgb = pixels[:,:,:3][:,:,::-1].astype("int16")
        sheet_rgb = (86,46,60) if encrypted else (231,236,223)
        text_rgb = (246,234,210) if encrypted else (45,70,58)
        assert (abs(rgb - sheet_rgb).max(axis=2) < 6).mean() > .4, "paper fill missing"
        assert (abs(rgb - text_rgb).max(axis=2) < 15).sum() > 120, "text ink missing"
        if encrypted: expect(reader.locator(".letter__recipient")).to_have_text("Dear friend,")
        box = reader.locator(".letter").bounding_box()
        assert abs(pixels.shape[1] - box["width"] * 2) < 4 and pixels.std() > 8
        reader.reload()
        expect(reader.locator(".stage__envelope canvas")).to_have_count(1)
        reader.close()
    page.goto(origin + "/public")
    expect(page.locator(".grid .card")).to_have_count(2)
    expect(page.locator(".card__preview")).to_have_count(0)
    expect(page.locator(".grid")).to_contain_text("寄自 落款测试")
    expect(page.locator(".grid .printed-envelope")).to_have_count(2)
    assert page.locator(".samples li").count() > 0
    summaries = page.request.get(origin + "/api/public").json()
    assert {item["envelopeDesign"] for item in summaries} == {"herbarium", "garnet"}
    hidden = next(item for item in summaries if item["hasPassword"])
    assert all(hidden[key] is None for key in ("title", "sender", "excerpt"))
    page.goto(origin + "/write")
    page.evaluate("() => { Storage.prototype.setItem = () => { throw new Error('storage unavailable') } }")
    open_editor()
    page.get_by_label("信件正文").fill("未保存")
    close_editor()
    expect(page.locator(".statusbar__save")).to_contain_text("失败")
    page.close()


def main():
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        env = {**os.environ, "WRANGLER_SEND_METRICS": "false", "WRANGLER_LOG_PATH": str(Path(temp) / "wrangler.log"), "CI": "1", "WRANGLER_HIDE_BANNER": "true"}
        wrangler = ["node", "node_modules/wrangler/bin/wrangler.js"]
        common = ["-c", "worker/wrangler.toml", "--local", "--persist-to", temp]
        subprocess.run(wrangler + ["d1", "migrations", "apply", "letter-db", *common], env=env, check=True)
        worker_port = port()
        api = f"http://127.0.0.1:{worker_port}"
        start(stack, wrangler + ["dev", *common, "--port", str(worker_port), "--ip", "127.0.0.1"], env, api + "/api/health")
        web_port = port()
        origin = f"http://127.0.0.1:{web_port}"
        vite = """import {createServer} from 'vite';
const server = await createServer({server:{host:'127.0.0.1',port:Number(process.argv[1]),strictPort:true,proxy:{'/api':process.argv[2]}}});
await server.listen();"""
        start(stack, ["node", "--input-type=module", "-e", vite, str(web_port), api], env, origin)
        with sync_playwright() as playwright:
            path = os.environ.get("LETTER_TEST_BROWSER")
            if not path and not Path(playwright.chromium.executable_path).exists():
                edge = Path(os.environ.get("ProgramFiles(x86)", "")) / "Microsoft/Edge/Application/msedge.exe"
                if edge.exists():
                    path = str(edge)
            browser = playwright.chromium.launch(executable_path=path)
            verify(browser, origin, temp)
            browser.close()
    print("PASS: local D1, drafts, retry after reload, public listings, Markdown and QR readback")


if __name__ == "__main__":
    main()
