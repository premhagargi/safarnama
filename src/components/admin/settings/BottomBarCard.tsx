"use client";

import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button } from "@/components/admin/ui/Button";
import { Icon } from "@/components/admin/ui/Icon";
import { NAV_GROUPS } from "@/components/admin/shell/nav";
import { SHORT_LABEL } from "@/components/admin/shell/BottomBar";
import { BOTTOM_BAR_SLOTS, DEFAULT_BOTTOM_BAR, bottomBarItems, saveBottomBar, useBottomBar } from "@/lib/admin/app/bottom-bar";
import { postToApp, useInAdminApp } from "@/lib/admin/app/app-mode";
import { cn } from "@/lib/admin/ui/cn";
import { toast } from "sonner";

/** Settings > Bottom bar: which four pages sit in the phone's bar, in what order. */
export function BottomBarCard() {
  const inApp = useInAdminApp();
  const chosen = useBottomBar();
  const full = chosen.length >= BOTTOM_BAR_SLOTS;
  const isDefault = chosen.join() === DEFAULT_BOTTOM_BAR.join();

  if (inApp) {
    return (
      <Card>
        <CardHeader title="Bottom bar" description="The app keeps its own choice of quick pages." />
        <CardBody>
          <Button icon="smartphone" onClick={() => postToApp({ type: "open-app-settings" })}>
            Choose in app settings
          </Button>
        </CardBody>
      </Card>
    );
  }

  const save = (next: string[]) => {
    if (!saveBottomBar(next)) toast.error("Couldn't save on this device", { description: "Your browser refused to store it. Private browsing can do this." });
  };
  const toggle = (href: string) => {
    if (chosen.includes(href)) {
      if (chosen.length === 1) return;
      save(chosen.filter((h) => h !== href));
    } else if (!full) save([...chosen, href]);
  };
  const move = (index: number, by: -1 | 1) => {
    const next = [...chosen];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    save(next);
  };

  return (
    <Card>
      <CardHeader
        title="Bottom bar"
        description={`The ${BOTTOM_BAR_SLOTS} pages in the bar on phones and tablets, in order. More always opens the full menu. Saved on this device.`}
        action={
          <Button size="sm" variant="ghost" icon="refresh" disabled={isDefault} onClick={() => save(DEFAULT_BOTTOM_BAR)}>
            Reset
          </Button>
        }
      />
      <CardBody className="space-y-5">
        <ol aria-label="In the bar now" className="space-y-1.5">
          {bottomBarItems(chosen).map((item, i) => (
            <li
              key={item.href}
              className="oxd-pop-in flex h-12 items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 pl-3 pr-1.5"
            >
              <span className="oxd-num w-4 text-center text-xs font-semibold text-stone-500">{i + 1}</span>
              <Icon name={item.icon} size={18} className="text-brand-crimson" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-stone-900">
                {item.label}
                {SHORT_LABEL[item.href] && <span className="hidden font-normal text-stone-500 sm:inline"> · shows as {SHORT_LABEL[item.href]}</span>}
              </span>
              <Button size="sm" variant="ghost" icon="arrowUp" aria-label={`Move ${item.label} left`} disabled={i === 0} onClick={() => move(i, -1)} />
              <Button
                size="sm"
                variant="ghost"
                icon="arrowDown"
                aria-label={`Move ${item.label} right`}
                disabled={i === chosen.length - 1}
                onClick={() => move(i, 1)}
              />
              <Button
                size="sm"
                variant="ghost"
                icon="close"
                aria-label={`Take ${item.label} out of the bar`}
                disabled={chosen.length === 1}
                onClick={() => toggle(item.href)}
              />
            </li>
          ))}
        </ol>

        <div>
          <p className="text-[13px] font-medium text-stone-900">Add a page</p>
          <p className="mt-0.5 text-xs text-stone-500">
            {full ? `The bar holds ${BOTTOM_BAR_SLOTS}. Take one out to add another.` : `${BOTTOM_BAR_SLOTS - chosen.length} free.`}
          </p>
          <div className="mt-3 space-y-4">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="pb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-stone-500">{group.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const on = chosen.includes(item.href);
                    return (
                      <button
                        key={item.href}
                        type="button"
                        aria-pressed={on}
                        disabled={!on && full}
                        onClick={() => toggle(item.href)}
                        className={cn(
                          "flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-quick disabled:cursor-not-allowed disabled:opacity-45",
                          on
                            ? "border-brand-crimson/40 bg-brand-crimson/10 font-medium text-stone-900"
                            : "border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50"
                        )}
                      >
                        <Icon name={on ? "check" : item.icon} size={15} className={on ? "text-brand-crimson" : "text-stone-500"} />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
