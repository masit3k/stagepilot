export type LibraryTab = "bands" | "musicians";

const TABS: readonly {
  readonly key: LibraryTab;
  readonly label: string;
  readonly path: string;
}[] = [
  { key: "bands", label: "Bands", path: "/library" },
  { key: "musicians", label: "Musicians", path: "/library/musicians" },
];

/** Záložky Library (Ruling 20): Bands | Musicians nad oběma seznamovými stránkami. */
export function LibraryTabs({
  active,
  navigate,
}: {
  active: LibraryTab;
  navigate: (path: string) => void;
}) {
  return (
    <nav className="library-tabs" aria-label="Library">
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            key={tab.key}
            type="button"
            className={
              isActive
                ? "button-ghost library-tabs__tab--active"
                : "button-ghost"
            }
            aria-current={isActive ? "page" : undefined}
            onClick={() => navigate(tab.path)}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
