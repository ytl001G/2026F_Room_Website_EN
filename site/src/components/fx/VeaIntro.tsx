import { VeaBadge } from '../ui/VeaBadge';
import { VeaMark } from './Glitch';

/**
 * 전환부 비아 첫 등장(메인): 주황 V가 다 나타나고 조금 뒤 좌상단 비아 상징(VeaBadge)과 똑같은 물결·원이 큰 V 둘레에 뜬다(VeaBadge를 크게 — 안 글씨는 비우고 큰 V를 위에 얹는다).
 * 말하는 동안(`speaking`) 물결은 VeaBadge처럼 출렁인다. `spread`면 물결·원을 걷고 V가 VEA로 벌어진다("줄여서 V.E.A."). 한글 이름은 띄우지 않는다.
 * 연출 레이어(.fx-layer)에 남아 있는 V는 이 덮개가 떠 있는 동안 CSS로 숨긴다(이 덮개의 V가 대신 보인다).
 */
export function VeaIntro({ speaking = false, spread = false }: { speaking?: boolean; spread?: boolean }) {
  return (
    <div className="fx-vea-intro" data-testid="fx-vea-intro" data-spread={spread} data-speaking={speaking || undefined}>
      <VeaBadge speaking={speaking} word="" />
      <VeaMark phase="hold" backdrop={false} spread={spread} testId="fx-vea-intro-v" />
    </div>
  );
}
