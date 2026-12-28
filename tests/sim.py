"""Balance table: how often the two test players win each stage. python3 tests/sim.py [seeds]"""
import asyncio, sys, pathlib
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent; N = int(sys.argv[1]) if len(sys.argv) > 1 else 6
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto(f'file://{R}/index.html'); await pg.evaluate('__hold=1'); await pg.add_script_tag(path=str(R / 'tests/bot.js'))
        print('stage | sharp, level 1: won stars | human, level 1: won stars | human, upgrading')
        rows = await pg.evaluate('''N => { const G=__game, out=[], go=(L,k,i,o)=>{ G.own={...G.fresh(),...o}; return BOT.play(L,k,100+i*77+L); };
          const f=a=>a.filter(q=>q.end=='won').length+'/'+a.length+' '+(a.reduce((x,q)=>x+q.stars,0)/a.length).toFixed(1)+' '+[...new Set(a.filter(q=>q.end!='won').map(q=>q.end+':'+q.left+' '+q.ammo))].slice(0,2).join(' ; ');
          for(let L=1;L<=G.ST.length;L++){ const s=[],h=[],u=[],lv=Math.min(5,1+Math.floor(L/5)); for(let i=0;i<N;i++){ s.push(go(L,'sharp',i,{})); h.push(go(L,'human',i,{})); u.push(go(L,'human',i,{mortar:lv,rocket:lv,guided:lv,eye:Math.min(3,L/6|0)})); } out.push([L,f(s),f(h),f(u)].join(' | ')); } return out; }''', N)
        print('\n'.join(rows)); await b.close()
asyncio.run(main())
