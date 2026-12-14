import { useSyncExternalStore, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import SwipeToast from "@/components/SwipeToast";

// The app's one toast system: a sonner-shaped API (toast / toast.success / .error / .warning / .info)
// rendered with SwipeToast. ponytail: plain module store, no provider; only <Toaster/> subscribes.
type Tone = "default" | "success" | "error" | "warning" | "info";
type Item = { id: number; tone: Tone; title: string; description?: string };
type Options = { description?: string };

const MAX_VISIBLE = 3;
let items: Item[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function push(tone: Tone, title: string, options?: Options) {
    items = [...items, { id: nextId++, tone, title, description: options?.description }].slice(-MAX_VISIBLE);
    emit();
}

function remove(id: number) {
    items = items.filter((item) => item.id !== id);
    emit();
}

export const toast = Object.assign((title: string, options?: Options) => push("default", title, options), {
    success: (title: string, options?: Options) => push("success", title, options),
    error: (title: string, options?: Options) => push("error", title, options),
    warning: (title: string, options?: Options) => push("warning", title, options),
    info: (title: string, options?: Options) => push("info", title, options),
});

const TONES: Record<Tone, { fuse: string; icon: ReactNode | null }> = {
    default: { fuse: "rgb(var(--brand))", icon: null },
    success: { fuse: "#10b981", icon: <CheckCircle2 className="h-4 w-4 text-emerald-500" /> },
    error: { fuse: "#e11d48", icon: <AlertCircle className="h-4 w-4 text-rose-500" /> },
    warning: { fuse: "#f59e0b", icon: <AlertTriangle className="h-4 w-4 text-amber-500" /> },
    info: { fuse: "#3b82f6", icon: <Info className="h-4 w-4 text-blue-500" /> },
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export function Toaster() {
    const list = useSyncExternalStore(subscribe, () => items);
    return (
        <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[200] flex w-[min(356px,calc(100vw-2rem))] flex-col [&>*]:pointer-events-auto">
            {list.map((item) => (
                <SwipeToast
                    key={item.id}
                    inline
                    title={item.title}
                    description={item.description}
                    icon={TONES[item.tone].icon}
                    fuseColor={TONES[item.tone].fuse}
                    background="var(--ui-raised)"
                    color="var(--ui-ink)"
                    duration={item.tone === "error" ? 6000 : 4000}
                    closeButton
                    onClose={() => remove(item.id)}
                />
            ))}
        </div>
    );
}
