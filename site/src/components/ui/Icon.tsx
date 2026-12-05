export type IconKind = '폴더' | '파일' | '잠김' | '비공개' | '실행' | '전송' | '음성' | '말소' | '옮겨짐' | '메일' | '로그';
export const ICON_KINDS: IconKind[] = ['폴더', '파일', '잠김', '비공개', '실행', '전송', '음성', '말소', '옮겨짐', '메일', '로그'];

/** 최소 디자인 아이콘: 정사각형 안에 종류 텍스트만 표시한다. */
export function Icon({ kind, label }: { kind: IconKind | string; label?: string }) {
  return (
    <span className="mn-icon" role="img" aria-label={label ?? kind} data-icon={kind}>
      {kind}
    </span>
  );
}
