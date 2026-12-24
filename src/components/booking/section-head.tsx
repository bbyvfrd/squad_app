// The heading of a part of a screen, on the screen itself and in its placeholder.
export function SectionHead({ title, id }: { title: string; id?: string }) {
  return (
    <div className="hm-sec">
      <h2 className="hm-sec-title" id={id}>
        {title}
      </h2>
    </div>
  );
}
