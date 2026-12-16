import {readFileSync,writeFileSync} from 'node:fs'
const notices = [
'山河逐鹿 · 公开试玩版 · 第三方素材与软件许可',
'角色及战马动作 · Retargeted animations · CC0 1.0',
'https://creativecommons.org/publicdomain/zero/1.0/',
'Kay Lousberg — KayKit Character Animations 1.1',
'https://kaylousberg.itch.io/kaykit-character-animations',
'Quaternius — Universal Animation Library, Standard, Volumes 1 and 2',
'https://quaternius.com/packs/universalanimationlibrary.html',
'https://quaternius.com/packs/universalanimationlibrary2.html',
'Quaternius — Horse',
'https://poly.pizza/m/qvTrSG9pZF',
'',
'Three.js 0.180.0 · https://threejs.org/',
readFileSync('node_modules/three/LICENSE','utf8').trim(),
'',
'Lucide 0.544.0 · https://lucide.dev/',
readFileSync('node_modules/lucide/LICENSE','utf8').trim(),
''
].join('\n')
writeFileSync('../THIRD_PARTY_NOTICES.txt',notices)
const html=readFileSync('山河逐鹿.html','utf8')
const meta='<meta name="description" content="山河逐鹿，三国即时战略游戏。扮演刘备，从成都起步，发展城池，调兵出征，或亲自上马领军。单人免费试玩，推荐桌面浏览器。">'
const result=html.replace('</title>','</title>'+meta).replace('</body>',()=>'<script type="text/plain" id="third-party-notices">\n'+notices+'</script></body>')
writeFileSync('山河逐鹿.html',result)
