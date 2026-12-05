import { ReportPasswordPanel } from './ReportPasswordPanel';

/** 실제 보고서 입력창을 그대로 재사용하되 입력과 제출은 안내만 표시한다. */
export function FakeInput({ onKey }: { onKey?: () => void }) {
  return <ReportPasswordPanel fake linked="noah" onAttempt={onKey} />;
}
