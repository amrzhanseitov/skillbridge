/** Full-bleed navy hero (Figma: hero-section — 64px padding, 20px gap, centered text; 48px title at 115% = 55px). */
export function MarketplaceHero() {
  return (
    <section className="w-full bg-navy">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center gap-5 px-4 py-12 text-center sm:px-8 sm:py-16 lg:px-16">
        <h1 className="w-full max-w-[900px] text-32 leading-[1.15] font-extrabold text-white sm:text-48 sm:leading-[55px]">
          Build experience through real company projects
        </h1>
        <p className="w-full max-w-[700px] text-16 leading-[1.5] text-muted sm:text-18">
          Apply to micro-projects posted by top companies. Complete tasks, submit deliverables, get certified practical
          feedback, and build your Skill Passport.
        </p>
      </div>
    </section>
  );
}
