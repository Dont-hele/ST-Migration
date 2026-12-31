"""Offline Chromium regression. Requires Python Playwright and Chromium."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parent
js = (base / 'index.js').read_text(encoding='utf8')
def piece(start, end):
    i = js.index(start)
    return js[i:js.index(end, i)]

handlers = ''.join(piece(a,b) for a,b in [
    ('const moduleNames','function gitLabel'), ('const make=', 'function publicReport'),
    ('function control(', 'function drawer'), ('function group(', 'function row('),
    ('const note=t=>','const gate=make'), ('function select5','let relayState'),
    ('function configure(scan)', '     const rules=()=>[...ui]')])
fixture = handlers + """}
const workspace=document.querySelector('.mg-scope-picker');
const keys=['chats','OpenAI Settings','very_long_module_name_'.repeat(6)];
const files=Array.from({length:1207},(_,i)=>({rel:'chats/'+i+'.jsonl',size:321600}));
const x={files,rules:[]};
configure({keys,files});
const job={id:'abc',label:'处理',source:'本机备份',stage:2,transfer:true,total:100,done:34,noCancel:true};
const strip=transferStrip(async cmd=>({...job,pausedAt:cmd==='pause'?Date.now():0}));
document.querySelector('.mg-transfer-rack').append(strip.el);
strip.draw(job);
"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=getenv('CHROMIUM_PATH'))
    page=browser.new_page(has_touch=True)
    page.set_default_timeout(3000)
    for width,font in [(280,16),(320,16),(360,20),(390,16),(430,18),(768,16),(1200,16)]:
        page.set_viewport_size({'width':width,'height':800})
        page.set_content(f"""<style>
        body{{margin:0;font-size:{font}px}}
        .menu_button{{color:rgb(13, 76, 83);width:2em!important;max-width:2em!important;height:2em!important;white-space:normal!important;word-break:break-all}}
        .mg-shell summary{{display:flex}}
        </style><div id="migration-a1"><div class="mg-shell"><div class="mg-view">
        <div class="mg-transfer-rack"></div><div class="inline-drawer-content">
        <details open class="mg-group"><summary>资料库</summary><div class="mg-scope-picker"></div></details>
        </div></div></div></div><div class="mg-float" style="--vh6:800px;--ratio6:.84;--top6:0px;display:none"></div>""")
        page.add_style_tag(path=str(base/'style.css'))
        page.evaluate("()=>{"+fixture+"}")
        page.get_by_text('暂停处理',exact=True).tap()
        for floating in (False,True):
            if floating:
                page.evaluate("""()=>{const root=document.querySelector('.mg-float');root.style.display='flex';root.append(document.querySelector('.mg-shell'))}""")
                page.get_by_text('继续处理',exact=True).tap()
            buttons=page.locator('.mg-quick button')
            stats=buttons.evaluate_all("""els=>els.map(e=>{
             const b=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(e);
             return [b.x,b.y,b.width,b.height,r.getClientRects().length,e.scrollWidth-e.clientWidth,getComputedStyle(e).color]})""")
            cols=sum(row[1]==stats[0][1] for row in stats)
            assert cols==(4 if width>=768 else 2),(width,floating,stats)
            assert all(w>=font*4 and h>=44 and lines==1 and over<=1 and color=='rgb(13, 76, 83)' for x,y,w,h,lines,over,color in stats),stats
            assert abs(sum(t[2] for t in stats[:cols])+(cols-1)*font*.5-page.locator('.mg-quick').bounding_box()['width'])<=2
            for label,index,value in [('清空',0,'off'),('全选',0,'all'),('全部自动',1,'auto'),('全部确认',1,'ask')]:
                page.get_by_text(label,exact=True).tap()
                assert page.locator('.mg-scope-picker select').evaluate_all('(els,i)=>els.filter((e,j)=>j%2===i).map(e=>e.value)',index)==[value]*3
            module=page.locator('.mg-module').first
            module.tap()
            page.locator('.mg-scope-picker select').first.select_option('except')
            assert '排除勾选项，包含新增' in module.inner_text()
            assert '接收前确认' in module.inner_text()
            assert page.locator('.mg-counts').first.locator('span').count()==3
            assert page.locator('.mg-module,.mg-policy,.mg-counts,.mg-counts span,.mg-scope-picker select,.mg-scope-picker').evaluate_all("""els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&(!e.offsetWidth||!e.matches('summary,select')||e.offsetHeight>=44))""")
            module.tap()
            print('PASS',width,font,'float' if floating else 'embedded',cols,round(stats[0][2]),round(stats[0][3]))
    browser.close()
