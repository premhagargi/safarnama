/**
 * A trip's name, "Varanasi: River and Ritual", with the place marked so that
 * word travels between the card and the trip's own page.
 */
export function PlaceName({ title, moveId }: { title: string; moveId: string }) {
  const [place, ...rest] = title.split(":");
  return (
    <>
      <span data-move={`name:${moveId}`} className="inline-block">{place}</span>
      {rest.length ? `:${rest.join(":")}` : null}
    </>
  );
}
