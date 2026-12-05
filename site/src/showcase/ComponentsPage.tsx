import { COMPONENTS } from './registry';

/** 화면·다이얼로그가 아닌 공용 컴포넌트를 실제 크기로 나열한다. */
export function ComponentsPage() {
  return (
    <div className="space-y-6">
      {COMPONENTS.map((c) => {
        const Demo = c.demo;
        return (
          <section key={c.id} data-component={c.id}>
            <h2 className="mb-2 text-sm font-semibold text-neutral-600">{c.title}</h2>
            <div className="rounded border border-neutral-200 bg-white">
              <Demo />
            </div>
          </section>
        );
      })}
    </div>
  );
}
