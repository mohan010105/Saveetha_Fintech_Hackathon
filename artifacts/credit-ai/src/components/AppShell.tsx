import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Brain, Gauge, ListTree, Scale, Sparkles } from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
};

const NAV: NavItem[] = [
  { label: "Score", href: "/", icon: Gauge, description: "Live decisioning & explainability" },
  { label: "Audit Log", href: "/audit", icon: ListTree, description: "Past decisions and history" },
  { label: "Fairness", href: "/fairness", icon: Scale, description: "Group disparity monitoring" },
  { label: "Model", href: "/model", icon: Brain, description: "Model card & metrics" },
];

function isActive(current: string, href: string): boolean {
  if (href === "/") return current === "/" || current === "";
  return current === href || current.startsWith(href + "/");
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="relative min-h-screen w-full text-foreground">
      <div className="fixed inset-0 -z-10 gradient-mesh" />
      <div className="fixed inset-0 -z-10 bg-background/80" />

      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar-background/80 backdrop-blur-xl">
          <div className="px-6 pt-7 pb-6">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-primary to-[hsl(320_80%_70%)] grid place-items-center shadow-lg shadow-primary/30">
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-semibold tracking-tight">Credit AI</span>
                <span className="text-[11px] text-muted-foreground">Explainability Suite</span>
              </div>
            </Link>
          </div>

          <nav className="px-3 flex-1 space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(location, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group relative flex items-start gap-3 rounded-lg px-3 py-2.5 transition-all",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                  )}
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded-lg ring-1 ring-primary/40 bg-primary/10"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <Icon className={cn("relative h-4 w-4 mt-0.5", active ? "text-primary" : "text-muted-foreground")} />
                  <div className="relative flex flex-col">
                    <span className="text-sm font-medium">{item.label}</span>
                    <span className="text-[11px] text-muted-foreground">{item.description}</span>
                  </div>
                </Link>
              );
            })}
          </nav>

          <div className="px-6 pb-6 pt-4 text-[11px] text-muted-foreground/80">
            <div className="rounded-lg border border-sidebar-border/70 p-3 bg-sidebar-accent/30">
              <div className="font-medium text-foreground/90 mb-1">Demo environment</div>
              <p>Synthetic data only. Decisions are deterministic and explainable end-to-end.</p>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Mobile top nav */}
          <div className="md:hidden border-b border-border bg-background/80 backdrop-blur-xl px-4 py-3 flex items-center gap-2 overflow-x-auto scrollbar-thin">
            {NAV.map((item) => {
              const active = isActive(location, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    active ? "bg-primary/15 text-primary" : "text-muted-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="flex-1 px-4 md:px-8 py-6 md:py-10 max-w-[1400px] w-full mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
