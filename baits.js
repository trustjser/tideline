let iconNumber = 0

// Each inline icon owns its gradients so the HUD and tackle box can coexist.
export function baitIcon(index) {
  const prefix = 'bait' + (++iconNumber) + '-'
  const defs = []
  const gradient = (name, colors, axis='x2="0" y2="1"') => {
    const id = prefix + name
    const stops = colors.split(' ').map(pair => {
      const [p,c] = pair.split(':')
      return `<stop offset="${p}%" stop-color="#${c}"/>`
    })
    defs.push(`<linearGradient id="${id}" ${axis}>${stops.join('')}</linearGradient>`)
    return `url(#${id})`
  }
  const path = (d,fill,stroke='none',w=.7) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
  const line = (d,c,w) => path(d,'none',c,w)
  const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
  const repeat = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('')
  const eye = (x,y,r,rim) => dot(x,y,r,'#132029') + dot(x,y,r*.88,rim) +
    dot(x-.05*r,y-.05*r,r*.67,'#071526') + dot(x-r*.29,y-r*.35,r*.23,'white') +
    dot(x+r*.35,y+r*.21,r*.105,'#b2d5f7')
  const glint = (x,y) => `<g transform="translate(${x} ${y})">${path('M-5 0L-.9-.7 0-5 .9-.7 5 0 .9.7 0 5-.9.7Z','#fffef5')}</g>`
  let art
  if (index === 0) {
    const shell = gradient('shell','0:f98954 12:ffd9a4 23:fff2d0 37:ffbf83 62:fb6d40 82:ec4525 100:fea669')
    const lower = gradient('lower','0:ed542a 18:fff5c8 39:ffbd80 80:ee4723 100:ffad64','x1="1" y1=".25" x2="0" y2=".65"')
    const tail = gradient('tail','0:ffc294 49:f8582f 85:e7421b 100:ffc588','x1="1" y1="0" x2="0" y2="1"')
    const joints = [
      'M45 13Q55 10 61 13Q55 22 53 34L41 34Q49 25 45 13Z',
      'M60 13Q68 13 74 18Q66 23 62 36L52 34Q53 20 60 13Z',
      'M73 17Q80 20 84 27Q74 27 69 39L61 36Q63 24 73 17Z',
      'M83 26Q89 32 87 39Q79 36 72 43L68 38Q72 28 83 26Z',
      'M87 38Q87 45 80 50L71 46 72 42Q79 36 87 38Z',
      'M80 50Q76 54 69 54L65 49 72 45Z'
    ]
    art =
      line('M25 24Q-23 16 51 5Q76 1 98 8M24 24C-6 23 0 54 26 55M18 25Q-4 22 7 9','#ffb078',1.05) +
      line('M31 25Q3 13 25 3M24 25Q-6 33 17 49M34 28Q19 42 4 40','#ff7742',.85) +
      repeat(6,i => {
        const x=28+i*4, y=41+i%3*2
        return line(`M${x} 30L${x-2} ${y-5}L${x-10} ${y}L${x-15} ${y+8-i*.8}`,'#ff6e3d',1.85) +
          line(`M${x} 30L${x-2} ${y-5}L${x-10} ${y}L${x-15} ${y+8-i*.8}`,'#ffe0a9',.8)
      }) +
      repeat(4,i => path(`M${51+i*6} ${31+i*1.7}q0 11 -12 14q6 -7 6 -15Z`,tail,'#ffb77b')) +
      path('M72 49 Q60 37 45 47Q52 54 65 53Q53 54 51 62Q65 63 73 52Z',tail,'#ffbb83') +
      path('M73 51Q56 46 43 55Q52 61 70 54Z',tail,'#ffbc75') +
      line('M69 52L46 55M67 50L50 47M68 54L55 60','#ffc386',.85) +
      joints.map((d,i) => path(d, i<2?shell:lower,'#d94f26',1.15) + line(d,'#ffe4ad',.55)).join('') +
      path('M9 17L26 19Q36 13 48 12Q52 19 46 30L44 36Q30 39 21 30L13 30 21 24Z',shell,'#ffbb81') +
      path('M22 28Q38 26 47 19Q41 30 32 34L22 30Z','#e74222') +
      line('M14 19L29 20Q40 15 47 16M23 31Q31 36 40 33M51 15Q66 13 76 22M80 30Q85 33 84 36','#ffeecd',1.18) +
      line('M28 26Q39 25 44 20M30 30L41 25M51 30Q63 28 68 34','#ffab6e',1.2) +
      repeat(8,i => dot(31+i*4.2,23+Math.sin(i*1.37)*2,.7,'#fff7d6')) +
      eye(23,23,4.05,'#ffbe76')
  } else if (index === 1) {
    const flank = gradient('flank','0:09233f 11:165686 24:1a93bb 36:6ccde3 43:38799d 55:cfe7e5 65:fff8db 75:e7f2ff 88:98bdd5 100:4c728c')
    const face = gradient('face','0:114568 28:4393ad 48:9bc9de 64:fff7d6 80:c5e8fc 100:5484a7','x1=".25" y1="0" x2=".6" y2="1"')
    const fins = gradient('fins','0:629bbb 50:1f455d 82:7897a0 100:c0c0aa')
    art = '<g transform="rotate(-12 50 32)">' +
      path('M32 19Q42 12 50 8L46 17L51 19ZM42 43L57 52L53 44ZM61 41L76 44L72 37Z',fins,'#93bdd0') +
      path('M72 33Q83 30 97 16Q95 25 88 33Q96 43 97 49Q82 40 72 37Z',fins,'#a9cbd5') +
      line('M79 34L95 20M81 34L93 25M81 36L94 44M78 36L95 47M38 18L48 11M41 19L47 14','#93b8c8',.67) +
      path('M4 33Q16 17 36 16C57 14 65 29 81 32L81 37Q74 37 61 42Q29 55 8 39L4 36 10 35Z',flank,'#a6d1e0') +
      path('M4 33Q15 18 31 17Q21 27 27 45Q16 45 5 37L10 35Z',face) +
      line('M6 33Q16 19 32 18Q51 15 67 27','#60dfff',1.3) +
      line('M5 35L16 35L19 33M28 22Q19 27 26 41M15 40Q25 40 21 30','#29526e',1.15) +
      line('M8 37L15 36M15 42Q27 41 22 29M29 23Q21 28 28 42','#fffde9',1.15) +
      repeat(9,i => dot(30+i*4.55,25+(.057*i*i),1.12-i*.06,'#153f5b')) +
      '<g opacity=".46">' + repeat(4,j => repeat(12-j*2,i => {
        const x = 30+i*3.4+1.6*(j%2), y = 28.5+j*3+.028*i*i
        return line(`M${x} ${y}q2 1.4 0 2.6`,'#f6ffff',.82)
      })) + '</g>' +
      line('M29 35Q55 31 78 35M30 44Q45 47 60 41','#ffffff',1.1) +
      path('M26 33Q33 33 45 40Q33 40 26 36Z',fins,'#6c929e') +
      line('M29 35L41 39','#cddecc',.87) +
      eye(15.5,29.4,4.76,'#ffe2a8') +
      '</g>'
  } else {
    const metal = gradient('metal','0:fffad9 19:bfcacf 36:ffffff 55:8b9dae 80:40556d 100:dae2eb')
    const gold = gradient('gold','0:ce1d15 12:ff3326 22:ff8714 30:ffed76 43:fff6be 53:ffcf2a 69:ec7805 80:ffae07 91:ffec86 100:af4204')
    const cheeks = gradient('cheeks','0:ff3324 43:ed3a0e 94:ffb014','x1=".9" y1=".55" x2=".04" y2=".4"')
    const hooks = 'M19 43L11 54Q7 60 4 53L3 45L6 49M11 54Q6 64 17 60Q21 59 22 52L19 55M11 54Q13 58 21 52L28 46L23 47'
    const ring = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${metal}" stroke-width="2.4"/>`
    art = line(hooks,'#405367',3.5) + line(hooks,metal,2.25) + line(hooks,'#e9fbff',.73) +
      line('M12 49L16 52M13 47L17 50M14 45L18 48','#f4451e',2) +
      ring(19,43,3) +
      '<g transform="rotate(-24 52 28)">' +
      ring(18,28,3.2) + ring(90,28,3.2) +
      path('M20 28C32 23 56 15 75 16Q85 16 89 27Q86 38 77 39C57 41 33 35 20 30Z',gold,'#ffbf42',1) +
      path('M55 19Q73 14 80 17Q88 21 89 27Q86 36 77 39L62 39L72 31Q74 18 55 19Z',cheeks) +
      path('M22 28Q51 16 72 17Q48 20 46 26Z','#ff4823') +
      '<g opacity=".67">' +
      repeat(8,i => {
        const x=29+i*5, d=3+i*.65
        return path(`M${x} 28l5 -${d}v${d}l-5 ${d}Z`,i%2?'#ffd958':'#fff7b4') +
          path(`M${x} 28l5 ${d}v-${d}Z`,i%2?'#f2630d':'#ff9e00')
      }) + '</g>' +
      line('M25 27Q55 18 78 18M22 29Q52 27 69 27M27 32Q52 39 72 38','#fff7b6',1.2) +
      line('M66 20Q76 27 65 36M68 21Q76 28 69 33','#fff18b',1) +
      eye(79,25.7,5.75,'#fff5bd') + glint(53,21) + '</g>'
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 64" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><defs>${defs.join('')}</defs>${art}</svg>`
}
