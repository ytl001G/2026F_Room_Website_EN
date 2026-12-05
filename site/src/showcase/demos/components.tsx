import { VeaBadge } from '../../components/ui/VeaBadge';
import { useState } from 'react';
import { ICON_KINDS, Icon, Logo, OrbitLogo } from '../../components';

/** 비아 상징(VeaBadge): 좌상단 실제 자리 + 가운데 크게. 버튼으로 말하기(햇살 파형)를 켜고 끈다. */
export function VeaOrbDemo() {
  const [speaking, setSpeaking] = useState(true);
  return (
    <div className="desk" data-person="lily" style={{ position: 'relative' }}>
      <VeaBadge speaking={speaking} />
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: 300, height: 300, transform: 'translate(-50%, -50%)' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', ['--orb' as string]: 1 }} className="vea-orb-big">
          <VeaBadge speaking={speaking} />
        </div>
      </div>
      <button type="button" className="mn-btn" style={{ position: 'absolute', right: 20, top: 20, zIndex: 90 }} onClick={() => setSpeaking((v) => !v)}>
        {speaking ? '말하기 끄기' : '말하기 켜기'}
      </button>
    </div>
  );
}

export function IconsDemo() {
  return (
    <div className="mn-row" style={{ padding: 16 }}>
      {ICON_KINDS.map((k) => (
        <Icon key={k} kind={k} />
      ))}
    </div>
  );
}


/** 로고 비교: 원본(한 덩어리) · 3D로 도는 판(움직이는 것 + 각도별 정지 그림). */
export function OrbitLogoDemo() {
  const box = { display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 10, color: '#aaa', fontSize: 13 };
  const red = { color: '#f55538' };
  return (
    <div style={{ padding: 32, background: '#111', display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div style={{ display: 'flex', gap: 48, alignItems: 'flex-end' }}>
        <div style={box}><Logo size={230} title="" style={red} /><span>원본</span></div>
        <div style={box}><OrbitLogo title="" motion="turn" style={{ ...red, height: 230 }} /><span>turn — 한 바퀴씩</span></div>
        <div style={box}><OrbitLogo title="" motion="swing" style={{ ...red, height: 230 }} /><span>swing — −15° ~ +45°</span></div>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end' }}>
        <div style={box}><OrbitLogo title="" motion="turn" globe style={{ ...red, height: 230 }} /><span>turn + 화살이 가리키는 지구(미리보기)</span></div>
        <div style={box}><OrbitLogo title="" motion="swing" globe style={{ ...red, height: 230 }} /><span>swing + 지구</span></div>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end' }}>
        {[-15, 0, 20, 45, 90, 180].map((a) => (
          <div key={a} style={box}><OrbitLogo title="" angle={a} style={{ ...red, height: 130 }} /><span>{a}°</span></div>
        ))}
      </div>
    </div>
  );
}
