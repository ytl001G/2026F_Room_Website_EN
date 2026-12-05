(() => { const out = [], scr = () => document.getElementById('pv-screen'), pv = () => document.getElementById('pv');
  const B = () => [...document.querySelectorAll('#pv-jump button')], go = t => B().find(b => b.textContent.startsWith(t)).click();
  const on = () => B().filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent).join('|');
  const log = (ok, l) => out.push((ok ? 'PASS ' : 'FAIL ') + l);
  setTimeout(() => {
    log(B().map(b => b.textContent.split(' (')[0]).join('>') === '시작 전>프롤로그>안전 모드 감지>알렉스의 승인 확보>오펠리아의 승인 확보>노아의 승인 확보>오펠리아 재방문>에바의 승인 확보>릴리의 승인>ALONE 입력 뒤>레버 내림 · 비아 등장>알렉스의 방>오펠리아의 방>노아의 방>에바의 방>릴리의 방>탈출 엔딩>행성 엔딩', '단계 순서 (노션 기준)');
    const t = scr().querySelector('[data-time]').textContent;
    go('노아의 승인 확보'); log(pv().className.includes('p1') && scr().querySelector('.lb-goal .goal').textContent === '노아의 승인 확보' && on().startsWith('노아의 승인 확보'), '1부 단계로 바로: 목표 · 지금 단계 표시 (' + on() + ')');
    log(scr().querySelector('[data-time]').textContent === t, '건너뛰어도 남은 시간 그대로');
    go('ALONE 입력 뒤'); log(!!scr().querySelector('.lb.off') && scr().querySelector('[data-prog]').textContent === '진행도 50%', '전환부: 버튼 막힘 · 진행도 50');
    go('에바의 방'); log(pv().className.includes('p2') && !!scr().querySelector('.vea') && on().startsWith('에바의 방'), '2부 단계로 바로: 비아 V');
    go('오펠리아의 승인 확보'); log(pv().className.includes('p1') && scr().querySelector('.lb-goal .goal').textContent === '오펠리아의 승인 확보', '뒤 단계에서 앞 단계로도');
    go('탈출 엔딩'); log(!!scr().querySelector('.black'), '엔딩: 검게 꺼짐');
    go('안전 모드 감지'); log(!!scr().querySelector('.sfpop') && on() === '안전 모드 감지', '안전 모드 감지 창');
  }, 500);
  setTimeout(() => { log(pv().className.includes('p1') && on().startsWith('알렉스의 승인 확보'), '안전 모드 감지 뒤 첫 목표 알렉스');
    const done = () => [...document.querySelectorAll('#pv-ctl button')].find(b => b.textContent === '목표 완료').click();
    go('알렉스의 방'); done(); setTimeout(done, 2500);  // 대사 둘이 겹침: 앞 대사의 '말 끝'(3.2초 이상)이 뒤 대사 도중에 옴
  }, 6000);
  setTimeout(() => { log(!!scr().querySelector('.vearow.talk'), '대사가 겹쳐도 말하는 동안 비아는 왼쪽 (앞 대사 끝 타이머가 가운데로 안 보냄)'); }, 6000 + 3400);
  setTimeout(() => { log(!scr().querySelector('.vearow.talk'), '마지막 대사가 끝나면 가운데로');
    const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); document.body.prepend(pre); }, 6000 + 11500);
})();
