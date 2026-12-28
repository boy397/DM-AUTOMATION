
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { ErrorState, SkeletonCard } from "@/components/Loading";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/lib/supabase";
import { detectCurrency, formatPrice, type Currency } from "@/lib/utils";
import { usePageTour, startTour } from "@/lib/usePageTour";
import { openProSubscriptionCheckout } from "@/lib/razorpayCheckout";
import { apiUrl } from "@/lib/api";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { toast } from "@/lib/toast";
import {
    Activity,
    AlertCircle,
    AlertTriangle,
    ArrowRight,
    BarChart3,
    Bell,
    Bookmark,
    Bot,
    Calendar,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronsUpDown,
    CircleHelp,
    ClipboardList,
    Clock,
    Copy,
    CreditCard,
    Crown,
    Download,
    ExternalLink,
    Eye,
    FileText,
    Gift,
    Hash,
    Headphones,
    Heart,
    Home,
    Image as ImageIcon,
    Inbox,
    Instagram,
    KeyRound,
    LayoutGrid,
    Link2,
    Lock,
    LogOut,
    Mail,
    Menu,
    MessageCircle,
    MessageSquare,
    MoreHorizontal,
    MousePointerClick,
    Pause,
    PenLine,
    Plus,
    Power,
    Radio,
    RefreshCw,
    Repeat2,
    Search,
    Send,
    Settings,
    ShieldCheck,
    Sparkles,
    Trash2,
    TrendingUp,
    Wand2,
    Workflow,
    X,
    User,
    UserPlus,
    Users,
} from "lucide-react";
import {
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { BrandMark } from "@/components/BrandMark";
import Stepper, { Step } from "@/components/Stepper";
import SquishSwitch from "@/components/SquishSwitch";
import GlideSelect from "@/components/GlideSelect";
import HoldButton from "@/components/HoldButton";
import StaggeredMenu from "@/components/StaggeredMenu";
import RubberSegment from "@/components/RubberSegment";
import { LinkInBioSection } from "@/components/LinkInBioSection";

interface Trigger {
    id: number;
    keyword: string;
    replyMessage: string;
    enabled: boolean;
    dmsSent?: number;
    triggerType?: string;
    status?: string;
    modifiedAt?: string | null;
}

// Visual (node-graph) automation summary from /api/flows. The full graph lives in the
// standalone Flow Builder route; here we only list/toggle/delete.
interface FlowSummary {
    id: string;
    name: string;
    enabled: boolean;
    triggerType?: string | null;
    nodeCount: number;
    updatedAt?: string | null;
}

interface Stats {
    followers: number | null;
    totalDmsSent: number;
    totalLinksSent: number;
    totalPublicReplies: number;
    dmsSentToday: number;
    failedDms: number;
    failedDmsThisMonth?: number;
    leadsCollected: number;
}

interface LogEntry {
    id: number;
    user: string;
    keyword: string;
    time: string;
    status: string;
    trigger: string;
    createdAt?: string | null;
}

interface SettingsData {
    botEnabled: boolean;
    instagramHandle: string;
    instagramAccountId: string;
    instagramUserId?: string;
    instagramUsername?: string;
    instagramConnectionStatus?: string;
    instagramTokenExpiresAt?: string | null;
    instagramPermissions?: string[];
    instagramConnectedAt?: string | null;
    instagramLastSyncedAt?: string | null;
    pageAccessToken: string;
    appSecret: string;
    verifyToken: string;
    defaultReplyMessage: string;
    fallbackPublicReply: string;
    successPublicReply: string;
    replyDelay: number;
    timezone: string;
}

interface UsageData {
    dmsThisMonth: number;
    dmLimit: number;
    contactsThisMonth: number;
    contactLimit: number;
    automationLimit?: number;
    instagramAccountLimit?: number;
    planName: string;
    plan?: "starter" | "pro";
    subscriptionStatus?: string;
    isPro?: boolean;
}

type FeatureAccess = {
    reTrigger: boolean;
    askForFollow: boolean;
    leadGen: boolean;
    advancedAnalytics: boolean;
    exportCsv: boolean;
    autoReply: boolean;
    growFollowers: boolean;
    leadGeneration: boolean;
    advancedFilters: boolean;
    prioritySupport: boolean;
};

type AccountPlanState = {
    plan: "starter" | "pro";
    planName: string;
    subscriptionStatus: string;
    isPro: boolean;
    currentPeriodEnd?: string | null;
    limits: {
        dmLimit: number;
        contactLimit: number;
        automationLimit: number;
        instagramAccountLimit: number;
    };
    featureAccess: FeatureAccess;
};

interface ProOfferData {
    currency: Currency;
    amount: number;
    renewalMonthly: number;
    eligible: boolean;
    disclaimer: string;
    reason: string;
}

type Tab = "home" | "automations" | "contacts" | "inbox" | "link-in-bio" | "analytics" | "referral" | "settings" | "help";
type SettingsTab = "profile" | "instagram" | "billing" | "security" | "notifications";
type AutomationDraft = {
    keyword: string;
    replyMessage: string;
    triggerType?: string;
    feature?: keyof FeatureAccess;
};
type InstagramMedia = {
    id: string;
    title: string;
    type: "Post" | "Reel" | "Carousel";
    caption: string;
    color: string;
    metric: string;
    thumbnailUrl?: string;
    mediaUrl?: string;
};
type ContactRecord = {
    id: string;
    name: string;
    username: string;
    email: string;
    source: string;
    sourceType: "Direct DM" | "Automation name" | "Comment keyword" | "Story reply" | "Live comment" | "Unknown source";
    relationship: "You Follow" | "Follows You" | "Mutual" | "Unknown";
    joined: string;
    joinedDate: string;
    lastInteraction: string;
    lastInteractionLabel: string;
    lastInteractionAt?: string;
    automation: string;
    keyword: string;
    avatar?: string;
    profileUrl?: string;
    capturedFields: Array<{ label: string; value: string }>;
    timeline: Array<{ label: string; time: string; tone: "purple" | "green" | "amber" | "slate" }>;
};
type ContactMetrics = {
    totalContacts: number;
    withEmail: number;
    activeToday: number;
    newThisWeek: number;
    fromAutomations: number;
};
type AutomationTemplate = {
    title: string;
    description: string;
    category: string;
    trigger: string;
    keyword: string;
    replyMessage: string;
    badge?: "Popular" | "Pro";
    icon: ReactNode;
};
type QuickAction = {
    title: string;
    copy: string;
    icon: ReactNode;
    cta: string;
    badge?: string;
    featured?: boolean;
    intent: string;
    setup: string;
    feature?: keyof FeatureAccess;
};
type ResponseConfig = {
    type: string;
    title: string;
    summary: string;
    fields?: string[];
};

const cx = (...classes: Array<string | false | undefined>) => classes.filter(Boolean).join(" ");

const inputCls =
    "w-full rounded-card border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-950 outline-none transition focus:border-brand/40 focus:ring-4 focus:ring-brand/10 placeholder:text-slate-400";

// Upgrade / Pro CTAs use the same brand button as everything else (free and Pro share one UI).
const goldCtaCls =
    "fx-btn bg-brand text-white shadow-[0_8px_20px_-8px_rgb(var(--brand)/0.55)] transition";

const goldCrownCls = "fill-[#E8C56C] text-[#C9972F]";

const zeroStats: Stats = {
    followers: null,
    totalDmsSent: 0,
    totalLinksSent: 0,
    totalPublicReplies: 0,
    dmsSentToday: 0,
    failedDms: 0,
    failedDmsThisMonth: 0,
    leadsCollected: 0,
};

const zeroUsage: UsageData = {
    dmsThisMonth: 0,
    dmLimit: 1000,
    contactsThisMonth: 0,
    contactLimit: 1000,
    automationLimit: 999999,
    instagramAccountLimit: 1,
    planName: "Starter",
    plan: "starter",
    subscriptionStatus: "inactive",
    isPro: false,
};

const starterFeatureAccess: FeatureAccess = {
    reTrigger: false,
    askForFollow: false,
    leadGen: false,
    advancedAnalytics: false,
    exportCsv: false,
    autoReply: false,
    growFollowers: false,
    leadGeneration: false,
    advancedFilters: false,
    prioritySupport: false,
};

const starterAccountPlan: AccountPlanState = {
    plan: "starter",
    planName: "Starter",
    subscriptionStatus: "inactive",
    isPro: false,
    limits: {
        dmLimit: 1000,
        contactLimit: 1000,
        automationLimit: 999999,
        instagramAccountLimit: 1,
    },
    featureAccess: starterFeatureAccess,
};

const zeroContactMetrics: ContactMetrics = {
    totalContacts: 0,
    withEmail: 0,
    activeToday: 0,
    newThisWeek: 0,
    fromAutomations: 0,
};

const defaultProOffer: ProOfferData = {
    currency: "INR",
    amount: 1,
    renewalMonthly: 499,
    eligible: false,
    disclaimer: "Renews at the regular Pro price unless cancelled.",
    reason: "Checking offer eligibility",
};

const previewStats: Stats = {
    followers: 12470,
    totalDmsSent: 3824,
    totalLinksSent: 2916,
    totalPublicReplies: 1184,
    dmsSentToday: 148,
    failedDms: 23,
    failedDmsThisMonth: 23,
    leadsCollected: 2916,
};

const previewTriggers: Trigger[] = [
    { id: 1, keyword: "guide", replyMessage: "Here is the creator growth guide you asked for: https://dmgennie.in/guide", enabled: true },
    { id: 2, keyword: "price", replyMessage: "Thanks for asking. Here is the pricing link: https://dmgennie.in/pricing", enabled: true },
    { id: 3, keyword: "demo", replyMessage: "Book a quick demo here: https://dmgennie.in/demo", enabled: true },
];

const previewActivity: LogEntry[] = [
    { id: 1, user: "@creator.alpha", keyword: "guide", time: "2 min ago", status: "sent", trigger: "guide" },
    { id: 2, user: "@growth.creator", keyword: "price", time: "9 min ago", status: "sent", trigger: "price" },
    { id: 3, user: "@reels.studio", keyword: "demo", time: "18 min ago", status: "sent", trigger: "demo" },
    { id: 4, user: "@creatorlab.in", keyword: "guide", time: "31 min ago", status: "closed", trigger: "guide" },
];

const previewContacts: ContactRecord[] = previewActivity.map((item) => ({
    id: `preview-${item.id}`,
    name: item.user.replace("@", "").replace(/[._]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    username: item.user,
    email: "No email captured",
    source: item.trigger ? `Keyword: ${item.trigger}` : "Instagram automation",
    sourceType: "Comment keyword",
    relationship: "Unknown",
    joined: item.time,
    joinedDate: "",
    lastInteraction: item.status === "sent" ? "DM sent" : "Follow-up needed",
    lastInteractionLabel: item.time,
    lastInteractionAt: "",
    automation: item.trigger ? `Keyword: ${item.trigger}` : "Instagram automation",
    keyword: item.keyword || "link",
    profileUrl: `https://www.instagram.com/${item.user.replace("@", "")}/`,
    capturedFields: [
        { label: "Keyword", value: item.keyword || "Unknown" },
        { label: "Source", value: item.trigger ? `Keyword: ${item.trigger}` : "Instagram automation" },
        { label: "Status", value: item.status === "sent" ? "Delivered" : "Needs follow-up" },
    ],
    timeline: [
        { label: `Commented keyword: ${item.keyword || "link"}`, time: item.time, tone: "purple" },
        { label: "Received welcome DM", time: item.time, tone: "green" },
        { label: "Added to contacts", time: item.time, tone: "slate" },
    ],
}));

const previewContactMetrics: ContactMetrics = {
    totalContacts: previewContacts.length,
    withEmail: previewContacts.filter((contact) => contact.email !== "No email captured").length,
    activeToday: 1,
    newThisWeek: previewContacts.length,
    fromAutomations: previewContacts.length,
};

const suggestedKeywords = ["link", "send", "price", "info", "demo", "guide", "offer", "course", "ebook", "discount", "buy", "join"];
const defaultCommentReplies = ["Got it, check your inbox!", "Great! Check your messages", "Sent :)", "Check your DM"];
const defaultFailedMessages = [
    "I tried to DM you but couldn't reach your inbox. Please send me a quick DM and I'll share the link right away.",
    "Looks like your DM settings blocked my message. Drop me a message and I'll send it over.",
];

const normalizeKeyword = (keyword: string) => keyword.replace("+", "").trim().toLowerCase();

const isValidHttpUrl = (value: string) => {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
};

const fallbackInstagramMedia: InstagramMedia[] = [
    {
        id: "all",
        title: "All posts & reels",
        type: "Carousel",
        caption: "Listen for keywords across every connected post and reel.",
        color: "from-slate-100 via-white to-brand-soft",
        metric: "All content",
    },
    {
        id: "creator-growth-reel",
        title: "Creator growth reel",
        type: "Reel",
        caption: "Comment GUIDE and I will send the free resource.",
        color: "from-brand via-brand to-brand",
        metric: "12.4K plays",
    },
    {
        id: "pricing-carousel",
        title: "Pricing carousel",
        type: "Carousel",
        caption: "Want the exact pricing? Drop PRICE below.",
        color: "from-slate-900 via-brand-hover to-brand/35",
        metric: "1.8K saves",
    },
    {
        id: "launch-announcement",
        title: "Launch announcement",
        type: "Post",
        caption: "DM automation is live. Comment LINK for early access.",
        color: "from-slate-900 via-brand-hover to-brand",
        metric: "3.2K likes",
    },
    {
        id: "client-result-reel",
        title: "Client result reel",
        type: "Reel",
        caption: "How we captured 247 leads from one reel.",
        color: "from-emerald-900 via-teal-600 to-cyan-300",
        metric: "8.6K plays",
    },
    {
        id: "lead-magnet-post",
        title: "Lead magnet post",
        type: "Post",
        caption: "Free checklist for creators. Comment CHECKLIST.",
        color: "from-brand-soft via-white to-brand-soft",
        metric: "984 clicks",
    },
];

const fallbackInstagramStories: InstagramMedia[] = [
    {
        id: "story-launch",
        title: "Launch countdown",
        type: "Post",
        caption: "Reply GO and I will send early access.",
        color: "from-brand via-brand to-brand",
        metric: "Expires in 18h",
    },
    {
        id: "story-poll",
        title: "Poll: which guide?",
        type: "Post",
        caption: "Reply GUIDE to get the winning resource.",
        color: "from-slate-900 via-brand-hover to-brand/35",
        metric: "Expires in 9h",
    },
    {
        id: "story-bts",
        title: "Behind the scenes",
        type: "Post",
        caption: "Reply INFO for the full toolkit.",
        color: "from-emerald-900 via-teal-600 to-cyan-300",
        metric: "Expires in 4h",
    },
];

const automationTemplates: AutomationTemplate[] = [
    {
        title: "Auto-DM links from comments",
        description: "Send a link instantly when someone comments a keyword on your post or reel.",
        category: "Drive traffic",
        trigger: "Post or Reel comment",
        keyword: "link",
        replyMessage: "Hey @username, here is the link you asked for.",
        badge: "Popular",
        icon: <MessageCircle className="h-5 w-5" />,
    },
    {
        title: "Generate leads with stories",
        description: "Collect emails from story replies before sending a resource or offer.",
        category: "Collect leads",
        trigger: "Story reply",
        keyword: "guide",
        replyMessage: "Thanks for replying. Drop your email and I will send the guide.",
        badge: "Pro",
        icon: <UserPlus className="h-5 w-5" />,
    },
    {
        title: "Respond to all your DMs",
        description: "Auto-reply to incoming DMs with a friendly first response and next step.",
        category: "Engage audience",
        trigger: "DM keyword",
        keyword: "hello",
        replyMessage: "Hey, thanks for reaching out. How can I help you today?",
        icon: <Bot className="h-5 w-5" />,
    },
    {
        title: "Grow followers from comments",
        description: "Ask users to follow before delivering links, guides, or bonuses.",
        category: "Grow followers",
        trigger: "Post or Reel comment",
        keyword: "follow",
        replyMessage: "Please follow this account first and I will send the link right away.",
        badge: "Pro",
        icon: <TrendingUp className="h-5 w-5" />,
    },
    {
        title: "Send affiliate product links",
        description: "Reply with product links and track clicks from creator campaigns.",
        category: "Drive traffic",
        trigger: "Post or Reel comment",
        keyword: "shop",
        replyMessage: "Here is the product link you asked for. Happy shopping.",
        icon: <Link2 className="h-5 w-5" />,
    },
    {
        title: "Collect emails before sending link",
        description: "Capture contact details from Instagram conversations before the final DM.",
        category: "Collect leads",
        trigger: "DM keyword",
        keyword: "resource",
        replyMessage: "Share your email and I will send the resource instantly.",
        badge: "Popular",
        icon: <ClipboardList className="h-5 w-5" />,
    },
];

const previewSettings: SettingsData = {
    botEnabled: true,
    instagramHandle: "@dmgennie.in",
    instagramAccountId: "17841400000000000",
    pageAccessToken: "EAAG...preview-token",
    appSecret: "preview-app-secret",
    verifyToken: "dmgennie-webhook-verify",
    defaultReplyMessage: "Hey! Here is the link you asked for.",
    fallbackPublicReply: "Please open your DMs and comment again so we can send the link.",
    successPublicReply: "Sent. Please check your DMs.",
    replyDelay: 2,
    timezone: "Asia/Kolkata",
};

const navItems: Array<{ key: Tab; label: string; icon: ReactNode }> = [
    { key: "home", label: "Home", icon: <Home className="h-4 w-4" /> },
    { key: "automations", label: "Automations", icon: <Bot className="h-4 w-4" /> },
    { key: "contacts", label: "Contacts", icon: <Users className="h-4 w-4" /> },
    { key: "inbox", label: "Inbox", icon: <Inbox className="h-4 w-4" /> },
    { key: "link-in-bio", label: "Link in Bio", icon: <Link2 className="h-4 w-4" /> },
    { key: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { key: "referral", label: "Refer & Earn", icon: <Gift className="h-4 w-4" /> },
    { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
    { key: "help", label: "Help", icon: <CircleHelp className="h-4 w-4" /> },
];

// One feedback channel for the whole app (src/lib/toast: SwipeToast, <Toaster /> mounted in App).
// ponytail: tone is read from the wording so the ~60 call sites stay one-liners; call
// toast.error/success directly where a message doesn't fit the pattern.
function notify(message: string) {
    if (/\b(unable|failed|couldn.?t|could not|error|not ready|invalid)\b/i.test(message)) toast.error(message);
    else if (/\b(saved|created|launched|updated|deleted|removed|copied|exported|connected|disconnected|activated|enabled|resumed|paused|refreshed|sent|submitted|added|set live|generated)\b/i.test(message)) toast.success(message);
    else toast(message);
}

// In-flight async actions by key. Buttons read `pending[key]` to show a spinner, and a repeat
// click while the action runs is ignored (tracked in a ref, so two clicks in one frame can't both start).
function usePending() {
    const inflight = useRef(new Set<string>());
    const [pending, setPending] = useState<Record<string, true>>({});
    const run = useCallback(async <T,>(key: string, fn: () => Promise<T>): Promise<T | undefined> => {
        if (inflight.current.has(key)) return undefined;
        inflight.current.add(key);
        setPending((prev) => ({ ...prev, [key]: true }));
        try {
            return await fn();
        } finally {
            inflight.current.delete(key);
            setPending((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
        }
    }, []);
    return { pending, run };
}
type RunPending = ReturnType<typeof usePending>["run"];

export default function Dashboard({ preview = false }: { preview?: boolean } = {}) {
    const navigate = useNavigate();
    const { signOut, session } = useAuth();

    const [tab, setTab] = useState<Tab>("home");
    const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
        try { return localStorage.getItem("dmgennie_sidebar_collapsed") === "1"; } catch { return false; }
    });
    const toggleSidebarCollapsed = useCallback(() => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            try { localStorage.setItem("dmgennie_sidebar_collapsed", next ? "1" : "0"); } catch { /* ignore */ }
            return next;
        });
    }, []);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    // Navigating from the mobile drawer should also close it.
    const handleNavigate = useCallback((next: Tab) => {
        setTab(next);
        setMobileNavOpen(false);
    }, []);
    const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [stats, setStats] = useState<Stats | null>(null);
    const [usage, setUsage] = useState<UsageData>(zeroUsage);
    const [accountPlan, setAccountPlan] = useState<AccountPlanState>(starterAccountPlan);
    const [dashboardDeliveryRate, setDashboardDeliveryRate] = useState<number | null>(null);
    const [proOffer, setProOffer] = useState<ProOfferData>(defaultProOffer);
    const [triggers, setTriggers] = useState<Trigger[]>([]);
    const [flows, setFlows] = useState<FlowSummary[]>([]);
    const [flowsLoading, setFlowsLoading] = useState(!preview);
    const [activity, setActivity] = useState<LogEntry[]>([]);
    const [contacts, setContacts] = useState<ContactRecord[]>([]);
    const [contactMetrics, setContactMetrics] = useState<ContactMetrics>(zeroContactMetrics);
    const [contactsLoading, setContactsLoading] = useState(false);
    const [settings, setSettings] = useState<SettingsData | null>(null);
    const [botEnabled, setBotEnabled] = useState(true);
    const [connected, setConnected] = useState(false);
    const [instagramPosts, setInstagramPosts] = useState<InstagramMedia[]>([]);
    const [instagramStories, setInstagramStories] = useState<InstagramMedia[]>([]);
    const [mediaLoading, setMediaLoading] = useState(false);
    const [connectModalOpen, setConnectModalOpen] = useState(false);
    const [settingsSaved, setSettingsSaved] = useState(false);
    const [addingTrigger, setAddingTrigger] = useState(false);
    const [newKeyword, setNewKeyword] = useState("");
    const [newReply, setNewReply] = useState("");
    const [syncing, setSyncing] = useState(false);
    const [automationSearch, setAutomationSearch] = useState("");
    const [automationStatus, setAutomationStatus] = useState("all");
    const [contactSearch, setContactSearch] = useState("");
    const [helpQuery, setHelpQuery] = useState("");
    const [openFaq, setOpenFaq] = useState(0);
    const [disconnectConfirmOpen, setDisconnectConfirmOpen] = useState(false);
    const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

    const showDashboardToast = notify;
    const { pending, run } = usePending();

    // Read the token through a ref so authFetch keeps a stable identity. Supabase
    // fires onAuthStateChange(TOKEN_REFRESHED) roughly hourly and on tab focus; with
    // [session] in the deps that rebuilt authFetch -> fetchAll -> the load effect,
    // re-running the whole dashboard query fan-out in the background.
    const tokenRef = useRef(session?.access_token);
    tokenRef.current = session?.access_token;

    const authFetch = useCallback((url: string, options: RequestInit = {}) => {
        const token = tokenRef.current;
        return fetch(apiUrl(url), {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(options.headers || {}),
            },
        });
    }, []);

    const loadContacts = useCallback(async () => {
        if (preview) {
            setContacts(previewContacts);
            setContactMetrics(previewContactMetrics);
            return true;
        }

        setContactsLoading(true);
        try {
            const response = await authFetch("/api/contacts");
            if (!response.ok) throw new Error("Contacts request failed");
            const data = await response.json();
            setContacts(Array.isArray(data.contacts) ? data.contacts : []);
            setContactMetrics({ ...zeroContactMetrics, ...(data.metrics || {}) });
            return true;
        } catch (error) {
            console.error("Contacts fetch failed", error);
            setContacts([]);
            setContactMetrics(zeroContactMetrics);
            return false;
        } finally {
            setContactsLoading(false);
        }
    }, [authFetch, preview]);

    const fetchAll = useCallback(async () => {
        setLoadError(false);
        if (preview) {
            setStats(previewStats);
            setUsage({
                dmsThisMonth: 5,
                dmLimit: 1000,
                contactsThisMonth: 1,
                contactLimit: 1000,
                automationLimit: 999999,
                instagramAccountLimit: 1,
                planName: "Starter",
                plan: "starter",
                subscriptionStatus: "inactive",
                isPro: false,
            });
            setAccountPlan(starterAccountPlan);
            setDashboardDeliveryRate(98);
            setProOffer(defaultProOffer);
            setTriggers(previewTriggers);
            setFlows([]);
            setActivity(previewActivity);
            setContacts(previewContacts);
            setContactMetrics(previewContactMetrics);
            setBotEnabled(previewSettings.botEnabled);
            setConnected(true);
            setSettings(previewSettings);
            setLoading(false);
            return;
        }

        try {
            const [dashRes, settingsRes, pricingRes] = await Promise.all([
                authFetch("/api/dashboard"),
                authFetch("/api/me?action=settings"),
                authFetch(`/api/billing?action=pricing&currency=${detectCurrency()}`).catch(() => null),
            ]);
            if (!dashRes.ok || !settingsRes.ok) throw new Error("Dashboard data request failed");

            const [dashData, settingsData, pricingData] = await Promise.all([
                dashRes.json(),
                settingsRes.json(),
                pricingRes?.ok ? pricingRes.json() : Promise.resolve(null),
            ]);
            setStats({ ...zeroStats, ...(dashData.stats || {}) });
            setUsage({ ...zeroUsage, ...(dashData.usage || {}) });
            setAccountPlan({
                plan: dashData.subscription?.plan || dashData.usage?.plan || "starter",
                planName: dashData.subscription?.planName || dashData.usage?.planName || "Starter",
                subscriptionStatus: dashData.subscription?.subscriptionStatus || dashData.usage?.subscriptionStatus || "inactive",
                isPro: Boolean(dashData.subscription?.isPro || dashData.usage?.isPro),
                currentPeriodEnd: dashData.subscription?.currentPeriodEnd || null,
                limits: {
                    dmLimit: safeNumber(dashData.limits?.dmLimit || dashData.usage?.dmLimit || zeroUsage.dmLimit),
                    contactLimit: safeNumber(dashData.limits?.contactLimit || dashData.usage?.contactLimit || zeroUsage.contactLimit),
                    automationLimit: safeNumber(dashData.limits?.automationLimit || dashData.usage?.automationLimit || zeroUsage.automationLimit || 999999),
                    instagramAccountLimit: safeNumber(dashData.limits?.instagramAccountLimit || dashData.usage?.instagramAccountLimit || zeroUsage.instagramAccountLimit || 1),
                },
                featureAccess: { ...starterFeatureAccess, ...(dashData.featureAccess || {}) },
            });
            setDashboardDeliveryRate(typeof dashData.deliveryRate === "number" ? dashData.deliveryRate : null);
            if (pricingData?.plans?.pro) {
                const cur: Currency = pricingData.currency === "USD" ? "USD" : "INR";
                setProOffer({
                    currency: cur,
                    amount: safeNumber(pricingData.proIntroOffer?.amount || pricingData.plans.pro.introOffer?.amount || 1),
                    renewalMonthly: safeNumber(pricingData.plans.pro.monthlyPrice || 499),
                    eligible: Boolean(pricingData.proIntroOffer?.eligible),
                    disclaimer: pricingData.proIntroOffer?.disclaimer || `Renews at ${formatPrice(cur, safeNumber(pricingData.plans.pro.monthlyPrice || 499))}/month unless cancelled.`,
                    reason: pricingData.proIntroOffer?.reason || "",
                });
            }
            setTriggers(dashData.triggers || []);
            setActivity(dashData.activityLog || []);
            authFetch("/api/flows")
                .then((res) => (res.ok ? res.json() : []))
                .then((list) => setFlows(Array.isArray(list) ? list : []))
                .catch(() => setFlows([]))
                .finally(() => setFlowsLoading(false));
            await loadContacts();
            setBotEnabled(Boolean(dashData.botEnabled));
            setConnected(Boolean(dashData.connected));
            setSettings(settingsData);
        } catch (e) {
            console.error("Fetch failed", e);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, [authFetch, loadContacts, preview]);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    // Each tab appears in place, not mid-scroll — reset to the top on switch.
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, [tab]);

    // First-visit tutorial for the active tab (skipped in the unauthenticated preview).
    usePageTour(!preview && !loading ? tab : null);

    // Load the connected account's real posts/reels and stories for the automation builder.
    useEffect(() => {
        if (preview) {
            setInstagramPosts(fallbackInstagramMedia.filter((media) => media.id !== "all"));
            setInstagramStories(fallbackInstagramStories);
            return;
        }
        if (!connected) {
            setInstagramPosts([]);
            setInstagramStories([]);
            return;
        }
        let cancelled = false;
        setMediaLoading(true);
        authFetch("/api/instagram/media")
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data) return;
                setInstagramPosts(Array.isArray(data.posts) ? data.posts : []);
                setInstagramStories(Array.isArray(data.stories) ? data.stories : []);
            })
            .catch(() => { if (!cancelled) { setInstagramPosts([]); setInstagramStories([]); } })
            .finally(() => { if (!cancelled) setMediaLoading(false); });
        return () => { cancelled = true; };
    }, [connected, preview, authFetch]);

    useEffect(() => {
        if (preview) return;
        const params = new URLSearchParams(window.location.search);
        const settingsTabParam = params.get("tab") as SettingsTab | null;
        const validSettingsTabs: SettingsTab[] = ["profile", "instagram", "billing", "security", "notifications"];
        const onSettingsRoute = window.location.pathname.startsWith("/dashboard/settings");
        if (onSettingsRoute || settingsTabParam) {
            setTab("settings");
            if (settingsTabParam && validSettingsTabs.includes(settingsTabParam)) {
                setSettingsTab(settingsTabParam);
            }
        }
        const igStatus = params.get("instagram");
        const connectedParam = params.get("connected");
        const errorParam = params.get("error");
        if (igStatus === "connected" || connectedParam === "true") {
            setConnected(true);
            setTab("settings");
            setSettingsTab("instagram");
            showDashboardToast("Instagram connected");
            fetchAll();
            window.history.replaceState({}, "", "/dashboard/settings?tab=instagram");
        } else if (igStatus === "error" || errorParam) {
            setTab("settings");
            setSettingsTab("instagram");
            showDashboardToast("Instagram connection failed. Please try again.");
            window.history.replaceState({}, "", "/dashboard/settings?tab=instagram");
        }
    }, [fetchAll, preview, showDashboardToast]);

    const displayStats = { ...zeroStats, ...(stats || {}) };
    const ownerName = preview
        ? "Prince"
        : String(session?.user?.user_metadata?.full_name || session?.user?.email?.split("@")[0] || "Creator").split(" ")[0] || "Creator";
    const activeTriggers = triggers.filter((t) => t.enabled).length;
    const leadsCollected = safeNumber(displayStats.leadsCollected);
    const attemptedMessages = safeNumber(displayStats.totalDmsSent) + safeNumber(displayStats.failedDms);
    const deliveryRate = dashboardDeliveryRate ?? (attemptedMessages > 0
        ? Math.max(0, Math.round((safeNumber(displayStats.totalDmsSent) / attemptedMessages) * 100))
        : null);

    const filteredTriggers = triggers.filter((trigger) => {
        const matchesSearch = `${trigger.keyword} ${trigger.replyMessage}`.toLowerCase().includes(automationSearch.toLowerCase());
        const status = trigger.enabled ? "live" : "paused";
        return matchesSearch && (automationStatus === "all" || automationStatus === status);
    });

    const handleLogout = async () => {
        try {
            await signOut();
            navigate("/signup");
        } catch {
            showDashboardToast("Something went wrong. Please try again.");
        }
    };

    const startProCheckoutNow = useCallback(async () => {
        if (preview) {
            navigate("/pricing");
            return;
        }
        try {
            const res = await authFetch("/api/billing?action=checkout", {
                method: "POST",
                body: JSON.stringify({ plan: "pro", billingCycle: "monthly", currency: detectCurrency() }),
            });
            const data = await res.json();
            if (res.ok && data.gateway === "dodo" && data.checkoutUrl) {
                window.location.href = data.checkoutUrl;
                return;
            }
            if (res.ok && data.subscriptionId) {
                await openProSubscriptionCheckout({
                    subscriptionId: data.subscriptionId,
                    customerName: session?.user?.user_metadata?.full_name,
                    customerEmail: session?.user?.email,
                    onSuccess: async (payment) => {
                        try {
                            const verifyRes = await authFetch("/api/billing?action=verify", {
                                method: "POST",
                                body: JSON.stringify({ ...payment, gateway: "razorpay" }),
                            });
                            const verification = await verifyRes.json();
                            if (!verifyRes.ok) throw new Error(verification.error || "Payment verification failed");
                            showDashboardToast("Pro subscription activated.");
                            await fetchAll();
                        } catch (error) {
                            showDashboardToast(error instanceof Error ? error.message : "Payment verification failed. Please contact support.");
                        }
                    },
                    onDismiss: async () => {
                        try {
                            await authFetch("/api/billing?action=abandon", {
                                method: "POST",
                                body: JSON.stringify({ gateway: "razorpay" }),
                            });
                            await fetchAll();
                        } catch {
                            // Server poller will reconcile pending status if request fails.
                        }
                        showDashboardToast("Payment was cancelled.");
                    },
                    onFailed: async () => {
                        try {
                            await authFetch("/api/billing?action=abandon", {
                                method: "POST",
                                body: JSON.stringify({ gateway: "razorpay" }),
                            });
                            await fetchAll();
                        } catch {
                            // Server poller will reconcile pending status if request fails.
                        }
                        showDashboardToast("Payment failed. Please try again.");
                    },
                });
                return;
            }
            if (res.ok && data.checkoutUrl) {
                window.location.href = data.checkoutUrl;
                return;
            }
            showDashboardToast(data.message || "Checkout is not ready yet. Please contact support.");
        } catch {
            showDashboardToast("Unable to start checkout. Please try again.");
        }
    }, [authFetch, fetchAll, navigate, preview, session?.user, showDashboardToast]);
    const startProCheckout = useCallback(() => run("checkout", startProCheckoutNow), [run, startProCheckoutNow]);

    useEffect(() => {
        if (preview) return;
        const params = new URLSearchParams(window.location.search);
        const checkoutParam = params.get("checkout");
        const gatewayParam = params.get("gateway");
        if (checkoutParam === "cancelled" || checkoutParam === "failed") {
            let cancelled = false;
            (async () => {
                try {
                    await authFetch("/api/billing?action=abandon", {
                        method: "POST",
                        body: JSON.stringify({ gateway: gatewayParam || "dodo", session_id: params.get("session_id") }),
                    });
                    if (!cancelled) await fetchAll();
                } catch {
                    // Server poller will reconcile pending status.
                } finally {
                    if (!cancelled) showDashboardToast("Payment was not completed.");
                    window.history.replaceState({}, "", window.location.pathname);
                }
            })();
            return () => {
                cancelled = true;
            };
        }
        if (checkoutParam !== "success" || gatewayParam !== "dodo") return;
        const sessionId = params.get("session_id");
        if (!sessionId) return;

        let cancelled = false;
        (async () => {
            try {
                // Poll briefly in case Dodo settles asynchronously right after redirect.
                for (let attempt = 0; attempt < 5; attempt++) {
                    if (cancelled) return;
                    const verifyRes = await authFetch("/api/billing?action=verify", {
                        method: "POST",
                        body: JSON.stringify({ gateway: "dodo", session_id: sessionId }),
                    });
                    const data = await verifyRes.json().catch(() => ({}));
                    if (cancelled) return;
                    if (verifyRes.ok && data.verified) {
                        showDashboardToast("Pro subscription activated.");
                        await fetchAll();
                        return;
                    }
                    if (verifyRes.status !== 402 || ['failed', 'expired', 'cancelled'].includes(String(data.status || '').toLowerCase())) {
                        showDashboardToast(data.error || "Unable to verify Dodo payment.");
                        await fetchAll();
                        return;
                    }
                    await new Promise((r) => setTimeout(r, 3000));
                }
                showDashboardToast("Payment still pending. We'll update your plan automatically once confirmed.");
            } catch {
                if (!cancelled) showDashboardToast("Unable to verify Dodo payment.");
            } finally {
                window.history.replaceState({}, "", window.location.pathname);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [authFetch, fetchAll, preview, showDashboardToast]);

    const openUpgradeModal = useCallback(() => setUpgradeModalOpen(true), []);

    const toggleBotNow = async () => {
        const next = !botEnabled;
        setBotEnabled(next);
        if (preview) {
            showDashboardToast(next ? "Automation enabled" : "Automation paused");
            return;
        }
        try {
            const res = await authFetch("/api/me?action=settings", {
                method: "PUT",
                body: JSON.stringify({ botEnabled: next }),
            });
            if (!res.ok) throw new Error("Unable to update automation status");
            showDashboardToast(next ? "Automation enabled" : "Automation paused");
        } catch {
            setBotEnabled(!next);
            showDashboardToast("Unable to update automation status.");
        }
    };

    const toggleBot = () => run("bot", toggleBotNow);

    const saveSettingsNow = async () => {
        if (!settings) return;
        try {
            if (!preview) {
                const res = await authFetch("/api/me?action=settings", {
                    method: "PUT",
                    body: JSON.stringify(settings),
                });
                if (!res.ok) throw new Error("Unable to save settings");
            }
            setSettingsSaved(true);
            showDashboardToast("Settings saved successfully");
            setTimeout(() => setSettingsSaved(false), 2500);
        } catch {
            showDashboardToast("Unable to save settings.");
        }
    };

    const saveSettings = () => run("settings", saveSettingsNow);

    const addTrigger = async (draft?: AutomationDraft): Promise<boolean> => {
        const keyword = (draft?.keyword ?? newKeyword).trim();
        const replyMessage = (draft?.replyMessage ?? newReply).trim();
        if (!keyword) return false;
        if (preview) {
            setTriggers((prev) => [
                ...prev,
                {
                    id: Date.now(),
                    keyword,
                    replyMessage: replyMessage || "Thanks for commenting. Here is the link.",
                    enabled: true,
                    triggerType: draft?.triggerType,
                },
            ]);
        } else {
            try {
                const res = await authFetch("/api/triggers", {
                    method: "POST",
                    body: JSON.stringify({
                        keyword,
                        replyMessage,
                        triggerType: draft?.triggerType,
                        feature: draft?.feature,
                    }),
                });
                const trigger = await res.json();
                if (!res.ok) {
                    if (trigger?.error === "PRO_REQUIRED" || trigger?.error === "PLAN_LIMIT_REACHED") {
                        openUpgradeModal();
                    }
                    showDashboardToast(trigger?.message || "Unable to create automation.");
                    return false;
                }
                setTriggers((prev) => [...prev, { ...trigger, triggerType: draft?.triggerType }]);
                showDashboardToast("Automation launched");
            } catch {
                showDashboardToast("Unable to save automation.");
                return false;
            }
        }
        setNewKeyword("");
        setNewReply("");
        setAddingTrigger(false);
        return true;
    };

    const updateTrigger = async (id: number, draft: AutomationDraft): Promise<boolean> => {
        const changes = { keyword: draft.keyword.trim(), replyMessage: draft.replyMessage.trim(), triggerType: draft.triggerType };
        if (!changes.keyword) return false;
        if (preview) {
            setTriggers((prev) => prev.map((item) => item.id === id ? { ...item, ...changes } : item));
            showDashboardToast("Automation updated");
            return true;
        }
        try {
            const res = await authFetch(`/api/triggers?id=${id}`, { method: "PUT", body: JSON.stringify(changes) });
            if (!res.ok) throw new Error("Unable to update automation");
            const updated = await res.json();
            setTriggers((prev) => prev.map((item) => item.id === id ? { ...item, ...updated, triggerType: changes.triggerType ?? item.triggerType } : item));
            showDashboardToast("Automation updated");
            return true;
        } catch {
            showDashboardToast("Unable to update automation.");
            return false;
        }
    };

    const deleteTriggerNow = async (id: number): Promise<boolean> => {
        try {
            if (!preview) {
                const res = await authFetch(`/api/triggers?id=${id}`, { method: "DELETE" });
                if (!res.ok) throw new Error("Unable to delete automation");
            }
            setTriggers((prev) => prev.filter((t) => t.id !== id));
            showDashboardToast("Automation deleted successfully");
            return true;
        } catch {
            showDashboardToast("Unable to delete automation.");
            return false;
        }
    };
    const deleteTrigger = async (id: number) => Boolean(await run(`delete-${id}`, () => deleteTriggerNow(id)));

    const toggleTriggerNow = async (id: number) => {
        const trigger = triggers.find((t) => t.id === id);
        if (!trigger) return;
        if (preview) {
            setTriggers((prev) => prev.map((item) => item.id === id ? { ...item, enabled: !item.enabled } : item));
            showDashboardToast(!trigger.enabled ? "Automation resumed" : "Automation paused");
            return;
        }
        try {
            const res = await authFetch(`/api/triggers?id=${id}`, {
                method: "PUT",
                body: JSON.stringify({ enabled: !trigger.enabled }),
            });
            if (!res.ok) throw new Error("Unable to update automation");
            const updated = await res.json();
            setTriggers((prev) => prev.map((item) => item.id === id ? { ...item, ...updated } : item));
            showDashboardToast(updated.enabled ? "Automation resumed" : "Automation paused");
        } catch {
            showDashboardToast("Unable to update automation.");
        }
    };

    const toggleTrigger = (id: number) => run(`trigger-${id}`, () => toggleTriggerNow(id));

    const openFlowBuilder = (id?: string) => navigate(`/dashboard/flows/${id || "new"}`);

    const toggleFlowNow = async (id: string) => {
        const flow = flows.find((f) => f.id === id);
        if (!flow) return;
        try {
            const res = await authFetch(`/api/flows?id=${id}`, {
                method: "PUT",
                body: JSON.stringify({ enabled: !flow.enabled }),
            });
            if (!res.ok) throw new Error("update failed");
            setFlows((prev) => prev.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f)));
            showDashboardToast(!flow.enabled ? "Flow set live" : "Flow paused");
        } catch {
            showDashboardToast("Unable to update flow.");
        }
    };

    const toggleFlow = (id: string) => run(`flow-${id}`, () => toggleFlowNow(id));

    const deleteFlowNow = async (id: string): Promise<boolean> => {
        try {
            const res = await authFetch(`/api/flows?id=${id}`, { method: "DELETE" });
            if (!res.ok) throw new Error("delete failed");
            setFlows((prev) => prev.filter((f) => f.id !== id));
            showDashboardToast("Flow deleted");
            return true;
        } catch {
            showDashboardToast("Unable to delete flow.");
            return false;
        }
    };
    const deleteFlow = async (id: string) => Boolean(await run(`flowdel-${id}`, () => deleteFlowNow(id)));

    const connectInstagramNow = async () => {
        if (preview) {
            setConnected(true);
            showDashboardToast("Instagram connected");
            return;
        }
        try {
            const res = await authFetch("/api/auth?action=instagram");
            const data = await res.json();
            if (data.url) window.location.href = data.url;
            else showDashboardToast("Instagram connection could not be started.");
        } catch (e) {
            console.error("Connect failed", e);
            showDashboardToast("Instagram content could not be loaded.");
        }
    };

    const connectInstagram = () => run("connect", connectInstagramNow);

    const performDisconnectInstagram = async (): Promise<boolean> => {
        try {
            if (!preview) {
                const res = await authFetch("/api/auth?action=disconnect", { method: "POST" });
                if (!res.ok) throw new Error("Unable to disconnect Instagram");
            }
            setConnected(false);
            if (settings) setSettings({ ...settings, instagramAccountId: "", instagramHandle: "", pageAccessToken: "" });
            showDashboardToast("Instagram disconnected");
            return true;
        } catch {
            showDashboardToast("Unable to disconnect Instagram.");
            return false;
        }
    };

    const disconnectInstagram = async () => {
        if (preview) {
            await performDisconnectInstagram();
            return;
        }
        setDisconnectConfirmOpen(true);
    };

    const syncProfile = async () => {
        setSyncing(true);
        if (preview) {
            setTimeout(() => {
                setStats((prev) => prev ? { ...prev, followers: 12890 } : prev);
                setSyncing(false);
                showDashboardToast("Instagram profile refreshed");
            }, 700);
            return;
        }
        try {
            const res = await authFetch("/api/auth?action=profile");
            if (res.ok) {
                const profile = await res.json();
                if (settings) setSettings({ ...settings, instagramHandle: `@${profile.username}` });
                setStats((prev) => prev ? { ...prev, followers: profile.followers_count || 0 } : prev);
                showDashboardToast("Instagram profile refreshed");
            } else {
                showDashboardToast("Please reconnect Instagram.");
            }
        } catch (e) {
            console.error("Sync failed", e);
            showDashboardToast("Instagram content could not be loaded.");
        } finally {
            setSyncing(false);
        }
    };

    const updatePassword = async (password: string) => {
        if (preview) {
            showDashboardToast("Password updated successfully");
            return;
        }
        try {
            const { error } = await supabase.auth.updateUser({ password });
            if (error) throw error;
            showDashboardToast("Password updated successfully");
        } catch {
            showDashboardToast("Unable to update password. Please try again.");
            throw new Error("Unable to update password");
        }
    };

    if (loading) {
        return <DashboardLoadingState />;
    }

    if (loadError) {
        return (
            <ErrorState
                title="Something went wrong"
                text="We couldn’t load your dashboard. Please refresh or try again."
                onRetry={() => {
                    setLoading(true);
                    setLoadError(false);
                    fetchAll();
                }}
            />
        );
    }

    return (
        <div className={cx("dmg-dash dmg-surface min-h-screen overflow-x-clip bg-slate-100 text-slate-950", accountPlan.isPro && "dmg-pro")}>
            {/* Mobile top bar — the sidebar is an off-canvas drawer below lg */}
            <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur lg:hidden">
                <Link to="/" className="flex items-center gap-2">
                    <BrandMark size={32} className="shrink-0" />
                    <span className="text-[16px] font-extrabold tracking-tight text-slate-900">DM-GENIE</span>
                </Link>
                <div className="flex items-center gap-2">
                    <ThemeToggle className="h-10 w-10" />
                    <button
                        type="button"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label="Open menu"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:text-brand"
                    >
                        <Menu className="h-5 w-5" />
                    </button>
                </div>
            </header>

            <div className="lg:flex">
                <Sidebar
                    activeTab={tab}
                    connected={connected}
                    usage={usage}
                    accountPlan={accountPlan}
                    proOffer={proOffer}
                    settings={settings}
                    botEnabled={botEnabled}
                    collapsed={sidebarCollapsed}
                    mobileOpen={mobileNavOpen}
                    onCloseMobile={() => setMobileNavOpen(false)}
                    onToggleCollapse={toggleSidebarCollapsed}
                    onToggleBot={toggleBot}
                    onConnect={() => setConnectModalOpen(true)}
                    onNavigate={handleNavigate}
                    onLogout={handleLogout}
                    onUpgrade={openUpgradeModal}
                />

                <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-4 xl:p-5">
                    <div className="mx-auto w-full max-w-[1400px] space-y-4">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={tab}
                                className="dash-stagger"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            >
                                {tab === "home" && (
                                    <HomePage
                                        connected={connected}
                                        stats={displayStats}
                                        activeTriggers={activeTriggers}
                                        leadsCollected={leadsCollected}
                                        ownerName={ownerName}
                                        proOffer={proOffer}
                                        activity={activity}
                                        accountPlan={accountPlan}
                                        instagramPosts={instagramPosts}
                                        handle={settings?.instagramHandle || "@dmgennie.in"}
                                        onCreateFlow={() => openFlowBuilder()}
                                        onNavigate={setTab}
                                        onConnect={() => setConnectModalOpen(true)}
                                        onUpgrade={openUpgradeModal}
                                    />
                                )}
                                {tab === "automations" && (
                                    <AutomationsPage
                                        triggers={filteredTriggers}
                                        search={automationSearch}
                                        status={automationStatus}
                                        addingTrigger={addingTrigger}
                                        newKeyword={newKeyword}
                                        newReply={newReply}
                                        onSearch={setAutomationSearch}
                                        onStatus={setAutomationStatus}
                                        onAddOpen={() => setAddingTrigger(true)}
                                        onAddCancel={() => { setAddingTrigger(false); setNewKeyword(""); setNewReply(""); }}
                                        onKeyword={setNewKeyword}
                                        onReply={setNewReply}
                                        onAdd={addTrigger}
                                        onUpdate={updateTrigger}
                                        pending={pending}
                                        run={run}
                                        flowsLoading={flowsLoading}
                                        onToggle={toggleTrigger}
                                        onDelete={deleteTrigger}
                                        onNavigate={setTab}
                                        onUpgrade={openUpgradeModal}
                                        proOffer={proOffer}
                                        accountPlan={accountPlan}
                                        connected={connected}
                                        instagramPosts={instagramPosts}
                                        instagramStories={instagramStories}
                                        mediaLoading={mediaLoading}
                                        onConnectAccount={() => setConnectModalOpen(true)}
                                        automationCount={triggers.length}
                                        flows={flows}
                                        onOpenFlowBuilder={openFlowBuilder}
                                        onToggleFlow={toggleFlow}
                                        onDeleteFlow={deleteFlow}
                                    />
                                )}
                                {tab === "contacts" && (
                                    <ContactsPage
                                        contacts={contacts}
                                        metrics={contactMetrics}
                                        loading={contactsLoading}
                                        search={contactSearch}
                                        onSearch={setContactSearch}
                                        onNavigate={setTab}
                                        onRefresh={loadContacts}
                                        accountPlan={accountPlan}
                                        onUpgrade={openUpgradeModal}
                                    />
                                )}
                                {tab === "inbox" && <InboxPage activity={activity} />}
                                {tab === "link-in-bio" && (
                                    <LinkInBioSection
                                        defaultHandle={settings?.instagramHandle || "@dmgennie.in"}
                                        defaultName={ownerName}
                                    />
                                )}
                                {tab === "analytics" && (
                                    <AnalyticsPage
                                        stats={displayStats}
                                        leadsCollected={leadsCollected}
                                        deliveryRate={deliveryRate}
                                        triggers={triggers}
                                        activity={activity}
                                        onNavigate={setTab}
                                        accountPlan={accountPlan}
                                        onUpgrade={openUpgradeModal}
                                        onRefresh={fetchAll}
                                        onReconnect={connectInstagram}
                                    />
                                )}
                                {tab === "referral" && <ReferralPage preview={preview} />}
                                {tab === "settings" && settings && (
                                    <SettingsPage
                                        settings={settings}
                                        settingsTab={settingsTab}
                                        connected={connected}
                                        syncing={syncing}
                                        saved={settingsSaved}
                                        botEnabled={botEnabled}
                                        ownerEmail={preview ? "prince@dmgennie.in" : session?.user?.email || "No email available"}
                                        ownerName={preview ? "Prince Saini" : String(session?.user?.user_metadata?.full_name || session?.user?.email?.split("@")[0] || "Creator")}
                                        stats={displayStats}
                                        usage={usage}
                                        onSettingsTab={setSettingsTab}
                                        onSettings={setSettings}
                                        onConnect={connectInstagram}
                                        onDisconnect={disconnectInstagram}
                                        onSync={syncProfile}
                                        onSave={saveSettings}
                                        onToggleBot={toggleBot}
                                        onPasswordUpdate={updatePassword}
                                        onToast={showDashboardToast}
                                    />
                                )}
                                {tab === "help" && <HelpPage query={helpQuery} openFaq={openFaq} onQuery={setHelpQuery} onOpenFaq={setOpenFaq} />}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </main>
            </div>
            <QuickDock activity={activity} onNavigate={handleNavigate} />
            {disconnectConfirmOpen && (
                <ConfirmInstagramDisconnectModal
                    onCancel={() => setDisconnectConfirmOpen(false)}
                    onConfirm={async () => {
                        if (await performDisconnectInstagram()) setDisconnectConfirmOpen(false);
                    }}
                />
            )}
            {upgradeModalOpen && (
                <UpgradeModal
                    proOffer={proOffer}
                    onClose={() => setUpgradeModalOpen(false)}
                    onUpgrade={startProCheckout}
                    busy={Boolean(pending.checkout)}
                />
            )}
            {connectModalOpen && (
                <ConnectInstagramModal
                    connected={connected}
                    handle={settings?.instagramHandle || "@your account"}
                    onConnect={connectInstagram}
                    connecting={Boolean(pending.connect)}
                    onDisconnect={disconnectInstagram}
                    onClose={() => setConnectModalOpen(false)}
                />
            )}
        </div>
    );
}

function DashboardLoadingState() {
    return (
        <div className="dmg-dash dmg-surface min-h-screen overflow-x-hidden bg-slate-100 text-slate-950">
            <div className="flex w-full">
                <aside className="hidden h-screen w-[272px] shrink-0 border-r border-slate-200 bg-white p-5 lg:block">
                    <div className="flex items-center gap-3">
                        <div className="dmgenie-shimmer h-11 w-11 rounded-card" />
                        <div className="space-y-2">
                            <div className="dmgenie-shimmer h-3 w-24 rounded-full" />
                            <div className="dmgenie-shimmer h-2 w-20 rounded-full" />
                        </div>
                    </div>
                    <div className="mt-5 rounded-card border border-slate-200 p-3">
                        <div className="dmgenie-shimmer h-9 w-full rounded-card" />
                        <div className="mt-3 space-y-2">
                            <div className="dmgenie-shimmer h-2 w-28 rounded-full" />
                            <div className="dmgenie-shimmer h-2 w-36 rounded-full" />
                        </div>
                    </div>
                    <div className="mt-6 space-y-3">
                        {Array.from({ length: 7 }).map((_, index) => (
                            <div key={index} className="flex items-center gap-3">
                                <div className="dmgenie-shimmer h-9 w-9 rounded-full" />
                                <div className="dmgenie-shimmer h-3 w-28 rounded-full" />
                            </div>
                        ))}
                    </div>
                    <div className="mt-8 rounded-card border border-slate-200 p-4">
                        <div className="dmgenie-shimmer h-3 w-28 rounded-full" />
                        <div className="mt-4 space-y-3">
                            <div className="dmgenie-shimmer h-2 w-full rounded-full" />
                            <div className="dmgenie-shimmer h-2 w-4/5 rounded-full" />
                        </div>
                    </div>
                </aside>

                <main className="min-w-0 flex-1 p-3 sm:p-4 xl:p-5" role="status" aria-label="Loading your dashboard">
                    <div className="mx-auto w-full max-w-[1400px] space-y-4">
                        <section className="rounded-card border border-white bg-white p-4 shadow-raised">
                            <div className="dmgenie-shimmer h-7 w-64 max-w-full rounded-full" />
                            <div className="dmgenie-shimmer mt-3 h-3 w-[28rem] max-w-full rounded-full" />
                            <div className="dmgenie-shimmer mt-4 h-12 w-full rounded-card" />
                            <div className="dmgenie-shimmer mt-4 h-11 w-56 rounded-control" />
                        </section>

                        <section className="space-y-3">
                            <div className="dmgenie-shimmer h-4 w-36 rounded-full" />
                            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                                {Array.from({ length: 4 }).map((_, index) => (
                                    <SkeletonCard key={index} rows={3} showIcon className="min-h-[150px]" />
                                ))}
                            </div>
                        </section>

                        <section className="rounded-card border border-white bg-white p-5 shadow-rest">
                            <div className="dmgenie-shimmer h-4 w-44 rounded-full" />
                            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                {Array.from({ length: 4 }).map((_, index) => (
                                    <div key={index} className="space-y-3">
                                        <div className="dmgenie-shimmer h-11 w-11 rounded-control" />
                                        <div className="dmgenie-shimmer h-3 w-20 rounded-full" />
                                        <div className="dmgenie-shimmer h-8 w-28 rounded-full" />
                                    </div>
                                ))}
                            </div>
                        </section>
                        <span className="sr-only">Loading your dashboard</span>
                    </div>
                </main>
            </div>
        </div>
    );
}

// Reusable popup mirroring the Settings → Instagram connection tab. Opened from the
// automation builder and the sidebar profile panel so users never have to leave the page.
function ConnectInstagramModal({ connected, handle, onConnect, connecting, onDisconnect, onClose }: { connected: boolean; handle: string; onConnect: () => void; connecting?: boolean; onDisconnect?: () => void; onClose: () => void }) {
    return (
        <ModalShell onClose={onClose}>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Instagram connection</h2>
                    <p className="mt-1 text-sm font-semibold text-slate-500">Connect your Instagram business account to automate DMs.</p>
                </div>
                <button onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-5 rounded-card border border-slate-100 bg-slate-50/70 p-6">
                {connected ? (
                    <div className="flex flex-col items-center gap-4 text-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100"><Instagram className="h-6 w-6" /></span>
                        <div>
                            <p className="text-sm font-semibold text-slate-900">{handle} is connected</p>
                            <p className="mt-1 text-xs font-semibold text-slate-500">Connected through secure Meta OAuth. No Instagram password is stored.</p>
                        </div>
                        {onDisconnect && (
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <SecondaryButton onClick={onDisconnect}>Disconnect</SecondaryButton>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-4 text-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand ring-1 ring-brand/15"><Instagram className="h-6 w-6" /></span>
                        <div>
                            <p className="text-sm font-semibold text-slate-900">No account connected yet</p>
                            <p className="mt-1 text-xs font-semibold text-slate-500">Connect your Instagram business account through Meta to start automating DMs.</p>
                        </div>
                        <PrimaryButton onClick={onConnect} loading={connecting}><Instagram className="h-4 w-4" /> Connect Instagram</PrimaryButton>
                    </div>
                )}
            </div>
        </ModalShell>
    );
}

function Sidebar({
    activeTab,
    connected,
    usage,
    accountPlan,
    proOffer,
    settings,
    botEnabled,
    collapsed,
    mobileOpen,
    onCloseMobile,
    onToggleCollapse,
    onToggleBot,
    onConnect,
    onNavigate,
    onLogout,
    onUpgrade,
}: {
    activeTab: Tab;
    connected: boolean;
    usage: UsageData;
    accountPlan: AccountPlanState;
    proOffer: ProOfferData;
    settings: SettingsData | null;
    botEnabled: boolean;
    collapsed: boolean;
    mobileOpen: boolean;
    onCloseMobile: () => void;
    onToggleCollapse: () => void;
    onToggleBot: () => void;
    onConnect: () => void;
    onNavigate: (tab: Tab) => void;
    onLogout: () => void;
    onUpgrade: () => void;
}) {
    const handle = settings?.instagramHandle || "@dmgennie.in";
    const { session } = useAuth();
    const [profilePanelOpen, setProfilePanelOpen] = useState(false);
    // Collapse only applies at lg+ (mobile always renders the full stacked card).
    const hideOnCollapse = collapsed ? "lg:hidden" : "";

    const accountName = session?.user?.user_metadata?.full_name || session?.user?.email?.split("@")[0] || handle;

    return (
        <>
            {/* Mobile drawer backdrop */}
            {mobileOpen && (
                <button
                    type="button"
                    aria-label="Close menu"
                    onClick={onCloseMobile}
                    className="fixed inset-0 z-[55] cursor-default bg-slate-900/40 backdrop-blur-sm lg:hidden"
                />
            )}
            {/* Layout ported from Untitled UI's sidebar-navigation-base: flush rail, brand on top,
                nav list, then feature card + account card pinned to the bottom. */}
            <aside className={cx(
                // Mobile: off-canvas drawer. Desktop (lg+): flush sticky rail; width toggles on collapse.
                // lg:overflow-visible so the account menu (beside the rail when collapsed) isn't clipped.
                "fixed inset-y-0 left-0 z-[60] w-[288px] max-w-[85vw] overflow-y-auto border-r border-slate-200 bg-white shadow-overlay transition-transform duration-300 lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-visible lg:shadow-none lg:transition-[width] lg:duration-300",
                mobileOpen ? "translate-x-0" : "-translate-x-full",
                collapsed ? "lg:w-[76px] lg:max-w-[76px]" : "lg:w-[272px] lg:max-w-[272px]"
            )}>
            <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="absolute right-0 top-6 z-50 hidden h-6 w-6 translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-rest transition hover:text-brand lg:flex"
            >
                {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>
            <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close menu"
                className="absolute right-3 top-3 z-50 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:text-brand lg:hidden"
            >
                <X className="h-4 w-4" />
            </button>
            <div className="flex h-full min-h-0 flex-col">
                <Link to="/" className={cx("flex items-center gap-2.5 px-5 pt-5", collapsed && "lg:justify-center lg:px-0")}>
                    <BrandMark size={32} className="shrink-0" />
                    <span className={hideOnCollapse}>
                        <span className="block text-[17px] font-extrabold leading-5 tracking-tight text-slate-900">DM-GENIE</span>
                        <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-400">Creator Dashboard</span>
                    </span>
                </Link>

                <nav data-tour="sidebar-nav" aria-label="Dashboard" className={cx("min-h-0 flex-1 overflow-y-auto px-3 pt-5", collapsed && "lg:px-2")}>
                    <RubberSegment
                        orientation="vertical"
                        aria-label="Dashboard pages"
                        items={navItems.map((item) => ({
                            value: item.key,
                            icon: <span className="flex h-5 w-5 shrink-0 items-center justify-center">{item.icon}</span>,
                            label: <span className={hideOnCollapse}>{item.label}</span>,
                            attrs: { "data-tour": `nav-${item.key}`, title: collapsed ? item.label : undefined },
                        }))}
                        value={activeTab}
                        onChange={(key: Tab) => onNavigate(key)}
                        trackColor="transparent"
                        thumbColor="var(--ui-highlight)"
                        textColor="var(--ui-ink-muted)"
                        activeTextColor="var(--ui-ink)"
                        size="lg"
                        radius={10}
                        inset={0}
                        className={cx("sidebar-nav", collapsed && "sidebar-nav--collapsed")}
                    />
                </nav>

                <div className={cx("mt-auto space-y-3 px-3 pb-4 pt-3", collapsed && "lg:px-2")}>
                    <div className={hideOnCollapse}>
                        <SidebarPlanCompact usage={usage} accountPlan={accountPlan} proOffer={proOffer} onUpgrade={onUpgrade} />
                    </div>
                    {!accountPlan.isPro && (
                        <button
                            onClick={onUpgrade}
                            title={collapsed ? "Upgrade to Pro" : undefined}
                            className={cx("flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-semibold", collapsed && "lg:px-0", goldCtaCls)}
                        >
                            <Crown className={cx("h-4 w-4", goldCrownCls)} />
                            <span className={hideOnCollapse}>
                                {accountPlan.subscriptionStatus === "payment_pending"
                                    ? "Complete payment"
                                    : proOffer.eligible
                                        ? `Start Pro for ${formatPrice(proOffer.currency, proOffer.amount)}`
                                        : "Upgrade to Pro"}
                            </span>
                        </button>
                    )}
                    <div className={cx("flex gap-1.5", collapsed && "lg:flex-col lg:items-center")}>
                        <button onClick={onLogout} title={collapsed ? "Logout" : undefined} className={cx("flex h-9 flex-1 items-center justify-center gap-2 rounded-full border border-rose-200/80 bg-rose-50/70 px-4 text-[13px] font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-100 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/20", collapsed && "lg:px-0")}>
                            <LogOut className="h-4 w-4" /> <span className={hideOnCollapse}>Logout</span>
                        </button>
                        <ThemeToggle className="h-9 w-9 shrink-0" />
                    </div>

                    {/* Account card (Untitled UI NavAccountCard pattern); its menu opens upward. */}
                    <div className="relative border-t border-slate-200 pt-3">
                        <button
                            type="button"
                            onClick={() => setProfilePanelOpen((open) => !open)}
                            aria-expanded={profilePanelOpen}
                            title={collapsed ? accountName : undefined}
                            className={cx("w-full rounded-card border border-slate-200 bg-white px-2.5 py-2 text-left transition hover:bg-slate-50", collapsed && "lg:border-0 lg:px-0")}
                        >
                            <div className={cx("flex items-center gap-2.5", collapsed && "lg:justify-center lg:gap-0")}>
                                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
                                    {handle.replace("@", "").charAt(0).toUpperCase() || "D"}
                                    <span
                                        title={connected ? "Instagram connected" : "Instagram disconnected"}
                                        className={cx("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white", connected ? "bg-emerald-500" : "bg-rose-500")}
                                    />
                                </div>
                                <div className={cx("min-w-0 flex-1", hideOnCollapse)}>
                                    <div className="truncate text-[13px] font-semibold leading-4 text-slate-900">{accountName}</div>
                                    <div className="truncate text-[11px] font-bold leading-4 text-slate-500">{session?.user?.email}</div>
                                </div>
                                <ChevronsUpDown className={cx("h-4 w-4 shrink-0 text-slate-400", hideOnCollapse)} />
                            </div>
                        </button>

                        {profilePanelOpen && (
                            <>
                                <button type="button" aria-hidden className="fixed inset-0 z-40 cursor-default" onClick={() => setProfilePanelOpen(false)} />
                                <div className={cx(
                                    "absolute bottom-full left-0 z-50 mb-2 w-full min-w-60 overflow-hidden rounded-card border border-slate-100 bg-white p-1.5 shadow-raised",
                                    collapsed && "lg:bottom-0 lg:left-full lg:mb-0 lg:ml-2 lg:w-60"
                                )}>
                                    <button
                                        type="button"
                                        onClick={() => { setProfilePanelOpen(false); onNavigate("settings"); }}
                                        className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[13px] font-bold text-slate-900 transition hover:bg-slate-50"
                                    >
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-600"><User className="h-4 w-4" /></span>
                                        View profile
                                    </button>
                                    {connected ? (
                                        <div className="flex w-full items-center justify-between gap-2.5 rounded-control px-2.5 py-2 text-left text-[13px] font-bold text-slate-900">
                                            <span className="flex items-center gap-2.5">
                                                <span className={cx("flex h-7 w-7 items-center justify-center rounded-full", botEnabled ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400")}><Power className="h-4 w-4" /></span>
                                                Automations {botEnabled ? "on" : "off"}
                                            </span>
                                            <ToggleSwitch active={botEnabled} onClick={onToggleBot} label="Automations on or off" />
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => { setProfilePanelOpen(false); onConnect(); }}
                                            className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[13px] font-bold text-slate-900 transition hover:bg-slate-50"
                                        >
                                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-brand"><Instagram className="h-4 w-4" /></span>
                                            Add Instagram account
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
            </aside>
        </>
    );
}

function SidebarPlanCompact({ usage, accountPlan, proOffer, onUpgrade }: { usage: UsageData; accountPlan: AccountPlanState; proOffer: ProOfferData; onUpgrade: () => void }) {
    const dmsProgress = usagePercent(usage.dmsThisMonth, usage.dmLimit);
    const contactsProgress = usagePercent(usage.contactsThisMonth, usage.contactLimit);
    const isPro = accountPlan.isPro;
    const isPaymentPending = accountPlan.subscriptionStatus === "payment_pending";
    const renewalLabel = accountPlan.currentPeriodEnd ? new Date(accountPlan.currentPeriodEnd).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : null;
    const planLabel = isPro ? "Pro" : isPaymentPending ? "Payment pending" : "Starter";
    const [expanded, setExpanded] = useState(isPro);

    return (
        <div
            className={cx(
                "rounded-card border p-2.5 transition-colors",
                isPro
                    ? "border-brand/35 bg-gradient-to-b from-white via-white to-brand-soft shadow-[0_10px_28px_-12px_rgb(var(--brand)/0.55)]"
                    : "border-slate-200 bg-slate-50"
            )}
        >
            <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="flex w-full items-center justify-between gap-2 text-left"
                aria-expanded={expanded}
            >
                <div>
                    <p className="text-[12px] font-semibold leading-4 text-slate-900">{planLabel} plan</p>
                    <p className="text-[10px] font-bold leading-3 text-slate-500">Plan & usage</p>
                </div>
                <span className="flex items-center gap-1.5">
                    <span className={cx("inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10px] font-semibold ring-1", isPro ? "bg-brand-soft text-brand ring-brand/25" : isPaymentPending ? "bg-white text-amber-700 ring-amber-100" : "bg-white text-slate-500 ring-slate-200")}>
                        {isPro && <Crown className="h-3 w-3 text-brand" />}
                        {planLabel}
                    </span>
                    <ChevronDown className={cx("h-4 w-4 text-slate-400 transition-transform duration-200", expanded && "rotate-180")} />
                </span>
            </button>

            <div
                className={cx(
                    "grid transition-all duration-300 ease-out",
                    expanded ? "mt-2 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                )}
            >
                <div className="overflow-hidden">
                    <div className="space-y-1.5">
                        <CompactUsageLine icon={<Send className="h-3.5 w-3.5" />} label="DMs" value={formatUsage(usage.dmsThisMonth, usage.dmLimit)} progress={dmsProgress} />
                        <CompactUsageLine icon={<User className="h-3.5 w-3.5" />} label="Contacts" value={formatUsage(usage.contactsThisMonth, usage.contactLimit)} progress={contactsProgress} />
                    </div>

                    {isPro ? (
                        <div className="mt-2 rounded-control bg-white px-2.5 py-2 text-[10.5px] font-bold leading-4 text-slate-600 ring-1 ring-slate-200">
                            <span className="font-semibold text-brand">Pro active.</span> {renewalLabel ? `Renews on ${renewalLabel}.` : "All Pro features unlocked."}
                        </div>
                    ) : (
                        <>
                            <p className="mt-2 text-[10.5px] font-bold leading-4 text-slate-500">
                                <span className="font-semibold text-slate-900">{isPaymentPending ? "Payment pending." : "Unlock Pro."}</span> {isPaymentPending ? "Complete payment to unlock Pro." : `${proOffer.eligible ? `First month ${formatPrice(proOffer.currency, proOffer.amount)}. ` : ""}More DMs, unlimited contacts & Pro tools.`}
                            </p>

                            <button
                                onClick={onUpgrade}
                                className={cx("mt-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold", goldCtaCls)}
                            >
                                <Crown className={cx("h-3.5 w-3.5", goldCrownCls)} />
                                {isPaymentPending ? "Complete payment" : proOffer.eligible ? `Start Pro for ${formatPrice(proOffer.currency, proOffer.amount)}` : "Upgrade now"}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

function CompactUsageLine({ icon, label, value, progress }: { icon: ReactNode; label: string; value: string; progress: number }) {
    return (
        <div>
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                    <span className="text-brand">{icon}</span>
                    {label}
                </span>
                <span className="font-semibold text-slate-900">{value}</span>
            </div>
            <div className="h-1 rounded-full bg-white">
                <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${progress}%` }}
                />
            </div>
        </div>
    );
}

function HomePage({
    connected,
    stats,
    activeTriggers,
    leadsCollected,
    ownerName,
    proOffer,
    activity,
    accountPlan,
    instagramPosts,
    handle,
    onCreateFlow,
    onNavigate,
    onConnect,
    onUpgrade,
}: {
    connected: boolean;
    stats: Stats;
    activeTriggers: number;
    leadsCollected: number;
    ownerName: string;
    proOffer: ProOfferData;
    activity: LogEntry[];
    accountPlan: AccountPlanState;
    instagramPosts: InstagramMedia[];
    handle: string;
    onCreateFlow: () => void;
    onNavigate: (tab: Tab) => void;
    onConnect: () => void;
    onUpgrade: () => void;
}) {
    const actions = [
        { title: "Auto DM from Comments", copy: "Send DMs to users who comment on your posts.", icon: <MessageCircle className="h-6 w-6" />, cta: "Create workflow", badge: "Popular", intent: "Best for links", setup: "2 min setup" },
        { title: "Grow Followers", copy: "Ask users to follow before delivering links.", icon: <TrendingUp className="h-6 w-6" />, cta: "Grow audience", badge: "Trending", featured: true, intent: "Audience growth", setup: "Ready flow", feature: "growFollowers" as const },
        { title: "Generate Leads", copy: "Capture emails and phone numbers from Instagram conversations.", icon: <UserPlus className="h-6 w-6" />, cta: "Build lead flow", intent: "Lead capture", setup: "Ready flow", feature: "leadGen" as const },
        { title: "Story Automation", copy: "Reply to story mentions and replies automatically.", icon: <ImageIcon className="h-6 w-6" />, cta: "Set up stories", intent: "Story replies", setup: "3 min setup", feature: "autoReply" as const },
    ];

    return (
        <div className="space-y-4">
            <section className="relative overflow-hidden rounded-card border border-white bg-white p-4 shadow-raised">
                <div className="relative space-y-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-slate-950 sm:text-[30px]">Welcome back, {ownerName}</h1>
                            {accountPlan.isPro && (
                                <span className="pro-chip inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold uppercase tracking-[0.12em]">
                                    <Crown className="h-3.5 w-3.5" /> Pro member
                                </span>
                            )}
                            <TourReplayButton tourKey="home" />
                        </div>
                        <p className="mt-1 max-w-2xl text-sm font-semibold leading-6 text-slate-500">
                            Launch flows, monitor delivery, and turn Instagram comments into leads from one calm workspace.
                        </p>
                    </div>

                    <HomeStartHereChecklist connected={connected} activeTriggers={activeTriggers} leadsCollected={leadsCollected} dmSent={stats.totalDmsSent > 0 || activity.some((entry) => entry.status === "sent")} onNavigate={onNavigate} onConnect={onConnect} />

                    {accountPlan.isPro ? (
                        <ProFeaturesShowcase onNavigate={onNavigate} />
                    ) : (
                        <button
                            onClick={onUpgrade}
                            className={cx("inline-flex h-11 items-center justify-center gap-2 rounded-control px-5 text-sm font-semibold", goldCtaCls)}
                        >
                            <Crown className={cx("h-4 w-4", goldCrownCls)} />
                            {accountPlan.subscriptionStatus === "payment_pending" ? "Complete payment" : proOffer.eligible ? `Start Pro for ${formatPrice(proOffer.currency, proOffer.amount)}` : "Upgrade to Pro"}
                        </button>
                    )}
                </div>
            </section>

            <div data-tour="home-quick-actions">
                <QuickActionGrid actions={actions} featureAccess={accountPlan.featureAccess} onNavigate={onNavigate} onUpgrade={onUpgrade} />
            </div>

            <MetricGrid stats={stats} leadsCollected={leadsCollected} activity={activity} />

            <RecentPostsSection
                posts={instagramPosts}
                handle={handle}
                connected={connected}
                onCreateFlow={onCreateFlow}
                onConnect={onConnect}
            />
        </div>
    );
}

const fallbackRecentPosts = [
    {
        id: "sample-1",
        caption: "Comment GUIDE below and I'll send you the exact Instagram DM automation workflow.",
        mediaUrl: "/brand-assets/boost-engagement.webp",
    },
    {
        id: "sample-2",
        caption: "Turn every reel comment into an instant DM lead capture flow — 24/7 on autopilot.",
        mediaUrl: "/brand-assets/convert-followers.webp",
    },
    {
        id: "sample-3",
        caption: "Drop LINK in the comments to grab our creator growth checklist automatically.",
        mediaUrl: "/brand-assets/meta-tech-provider-panel.webp",
    },
];

function RecentPostsSection({
    posts,
    handle,
    connected,
    onCreateFlow,
    onConnect,
}: {
    posts: InstagramMedia[];
    handle: string;
    connected: boolean;
    onCreateFlow: () => void;
    onConnect: () => void;
}) {
    const displayPosts = posts.length > 0
        ? posts.slice(0, 3).map((p) => ({
            id: p.id,
            caption: p.caption || "Automated DM flow ready for this post.",
            mediaUrl: p.thumbnailUrl || p.mediaUrl || "",
        }))
        : fallbackRecentPosts;

    return (
        <section className="space-y-4 pt-1">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-[20px] font-semibold tracking-[-0.03em] text-slate-950">Recent posts</h2>
                    <p className="mt-0.5 text-sm font-semibold text-slate-500">
                        Pick a post, set a keyword, and turn commenters into DMs — without lifting a finger.
                    </p>
                </div>
                {!connected && posts.length === 0 && (
                    <button
                        type="button"
                        onClick={onConnect}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-brand/30 hover:text-brand"
                    >
                        <Instagram className="h-3.5 w-3.5" />
                        Connect Instagram for live posts
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {displayPosts.map((post) => (
                    <article
                        key={post.id}
                        className="flex flex-col overflow-hidden rounded-card border border-slate-200 bg-white shadow-rest transition hover:border-brand/30 hover:shadow-raised"
                    >
                        {/* IG card header */}
                        <div className="flex items-center justify-between px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-tr from-brand via-accent-violet to-accent-cyan p-[2px]">
                                    <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[10px] font-semibold text-brand">
                                        {handle.replace("@", "").charAt(0).toUpperCase() || "D"}
                                    </span>
                                </span>
                                <span className="text-xs font-semibold text-slate-900">{handle}</span>
                            </div>
                            <MoreHorizontal className="h-4 w-4 text-slate-400" />
                        </div>

                        {/* Media */}
                        <div className="relative aspect-[4/5] w-full overflow-hidden bg-slate-950">
                            {post.mediaUrl ? (
                                <img
                                    src={post.mediaUrl}
                                    alt={post.caption}
                                    className="h-full w-full object-cover"
                                    loading="lazy"
                                />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand/20 via-accent-violet/20 to-accent-cyan/20 text-slate-400">
                                    <ImageIcon className="h-10 w-10" />
                                </div>
                            )}
                        </div>

                        {/* IG action icons + caption + CTA */}
                        <div className="flex flex-1 flex-col p-3.5">
                            <div className="flex items-center justify-between text-slate-500">
                                <div className="flex items-center gap-3">
                                    <Heart className="h-4 w-4" />
                                    <MessageCircle className="h-4 w-4" />
                                    <Repeat2 className="h-4 w-4" />
                                    <Send className="h-4 w-4" />
                                </div>
                                <Bookmark className="h-4 w-4" />
                            </div>

                            <p className="mt-2.5 line-clamp-2 flex-1 text-xs font-medium leading-relaxed text-slate-600">
                                {post.caption}
                            </p>

                            <button
                                type="button"
                                onClick={onCreateFlow}
                                className="fx-btn premium-button mt-3.5 flex h-10 w-full items-center justify-center rounded-full px-4 text-xs font-semibold text-white"
                            >
                                Create flow for this post
                            </button>
                        </div>
                    </article>
                ))}
            </div>
        </section>
    );
}

function ProFeaturesShowcase({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
    const features = [
        { title: "Advanced analytics", copy: "Charts, conversion funnels, content performance.", icon: <BarChart3 className="h-5 w-5" />, tab: "analytics" as Tab },
        { title: "Export contacts", copy: "Download leads as CSV for your CRM.", icon: <Download className="h-5 w-5" />, tab: "contacts" as Tab },
        { title: "Pro automations", copy: "Lead capture, ask-for-follow, re-trigger flows.", icon: <Crown className="h-5 w-5" />, tab: "automations" as Tab },
    ];
    return (
        <div className="rounded-card border border-brand/25 bg-brand-soft/60 p-3.5">
            <div className="mb-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white ring-1 ring-brand/20">
                    <Crown className={cx("h-4 w-4", goldCrownCls)} />
                </span>
                <div>
                    <h3 className="text-sm font-semibold text-slate-900">Your Pro features</h3>
                    <p className="text-[11px] font-bold text-brand">Jump to advanced tools unlocked with your plan.</p>
                </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {features.map((feature) => (
                    <button
                        key={feature.title}
                        onClick={() => onNavigate(feature.tab)}
                        className="group flex items-start gap-3 rounded-control border border-white bg-white/85 p-3 text-left transition hover:border-brand/40 hover:bg-white"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand ring-1 ring-brand/20">
                            {feature.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 text-[13px] font-semibold text-slate-900">
                                {feature.title}
                                <ArrowRight className="h-3.5 w-3.5 text-brand transition group-hover:translate-x-0.5" />
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold leading-4 text-slate-500">{feature.copy}</p>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
}

function HomeStartHereChecklist({ connected, activeTriggers, leadsCollected, dmSent, onNavigate, onConnect }: { connected: boolean; activeTriggers: number; leadsCollected: number; dmSent: boolean; onNavigate: (tab: Tab) => void; onConnect: () => void }) {
    const steps = [
        { label: "Connect Instagram", done: connected, go: onConnect },
        { label: "Create automation", done: activeTriggers > 0, go: () => onNavigate("automations") },
        { label: "Send test DM", done: dmSent, go: () => onNavigate("automations") },
        { label: "Collect first lead", done: leadsCollected > 0, go: () => onNavigate("contacts") },
    ];
    const complete = steps.filter((step) => step.done).length;
    const allDone = complete === steps.length;
    const progress = (complete / steps.length) * 100;
    const nextStep = steps.find((step) => !step.done);

    if (allDone) return null;

    return (
        <div className="rounded-card border border-slate-100 bg-white/80 px-3.5 py-2.5 shadow-rest backdrop-blur">
            <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
                    <CheckCircle2 className="h-4 w-4" />
                </span>
                <div className="min-w-0 shrink-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Start Here</p>
                    <p className="text-xs font-semibold text-slate-900">{complete} of {steps.length} completed</p>
                </div>
                <div className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-slate-100 sm:block">
                    <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>

                <ul className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    {steps.map((step) => (
                        <li key={step.label}>
                            <button
                                type="button"
                                onClick={step.go}
                                disabled={step.done}
                                className={cx(
                                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                                    step.done ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100" : "bg-slate-50 text-slate-600 ring-1 ring-slate-100 hover:bg-slate-100"
                                )}
                            >
                                <span className={cx("flex h-4 w-4 items-center justify-center rounded-full", step.done ? "bg-emerald-100 text-emerald-600" : "bg-white text-slate-400 ring-1 ring-slate-200")}>
                                    {step.done ? <Check className="h-3 w-3 stroke-[3]" /> : <span className="h-1 w-1 rounded-full bg-current" />}
                                </span>
                                <span className="truncate">{step.label}</span>
                            </button>
                        </li>
                    ))}
                </ul>

                <button
                    type="button"
                    onClick={() => (nextStep ?? steps[0]).go()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-950 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-slate-800"
                >
                    Continue <ArrowRight className="h-3 w-3" />
                </button>
            </div>
        </div>
    );
}

function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.03em] text-slate-900">{title}</h2>
                {subtitle && <p className="mt-0.5 text-[13px] font-semibold leading-5 text-slate-500">{subtitle}</p>}
            </div>
            {action}
        </div>
    );
}

function QuickActionGrid({
    actions,
    featureAccess,
    onNavigate,
    onUpgrade,
}: {
    actions: QuickAction[];
    featureAccess: FeatureAccess;
    onNavigate: (tab: Tab) => void;
    onUpgrade: () => void;
}) {
    return (
        <section className="space-y-3">
            <SectionHeading
                title="Quick Actions"
                subtitle="Choose the outcome you want, then launch the right Instagram automation."
                action={<span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">4 starter flows</span>}
            />

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {actions.map((action) => {
                    const locked = Boolean(action.feature && !featureAccess[action.feature]);
                    return (
                    <button
                        key={action.title}
                        onClick={() => locked ? onUpgrade() : onNavigate("automations")}
                        className={cx(
                            "group relative flex min-h-[132px] flex-col overflow-hidden rounded-card bg-white p-4 text-left transition duration-200",
                            action.featured
                                ? "border border-brand/25 bg-white hover:border-brand/40"
                                : "border border-slate-200 shadow-rest hover:border-brand/15",
                            locked && "border-brand/20 bg-brand-soft/40"
                        )}
                    >
                        <div className="mb-3 flex items-start justify-between gap-3">
                            <span className={cx(
                                "flex h-10 w-10 shrink-0 items-center justify-center rounded-control transition",
                                action.featured ? "bg-brand text-white ring-1 ring-brand/20" : "bg-brand-soft text-brand group-hover:bg-brand group-hover:text-white"
                            )}>
                                {action.icon}
                            </span>

                            <span className="flex items-center gap-1.5">
                                {action.badge && (
                                    <span className={cx(
                                        "inline-flex h-5 items-center rounded-full px-2 text-[9px] font-semibold uppercase tracking-[0.06em] ring-1",
                                        action.badge === "Popular"
                                            ? "bg-orange-50 text-orange-600 ring-orange-100"
                                            : "bg-pink-50 text-pink-600 ring-pink-100"
                                    )}>
                                        {action.badge}
                                    </span>
                                )}
                                {locked && <SmallBadge label="Pro" tone="gold" />}
                            </span>
                        </div>

                        <div className="min-h-0 flex-1">
                            <h3 className="text-[16px] font-semibold leading-5 tracking-tight text-slate-900">{action.title}</h3>
                            <p className="mt-1.5 line-clamp-2 text-[12px] font-semibold leading-5 text-slate-500">{action.copy}</p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="inline-flex h-6 items-center rounded-full bg-slate-50 px-2 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-100">{action.intent}</span>
                                <span className={cx("inline-flex h-6 items-center rounded-full px-2 text-[10px] font-semibold ring-1", action.featured ? "bg-brand-soft text-brand ring-brand/20" : "bg-brand-soft text-brand ring-brand/15")}>{action.setup}</span>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-brand">
                                {locked ? "Upgrade to Pro" : action.cta}
                                {locked ? <Lock className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />}
                            </span>
                        </div>
                    </button>
                    );
                })}
            </div>
        </section>
    );
}

// Meta only allows replying to a user within 24h of their last message. We fire the
// follow-up at 23h50m to stay safely inside that window; the delay is fixed, not user-editable.
const FOLLOW_UP_WINDOW_LABEL = "24 hours";
const FOLLOW_UP_POLICY_NOTE = "Meta policy allows replies only within 24 hours of the user's last message. To stay safely inside the window, follow-ups are sent at 23 hours 50 minutes.";

const tonePalette: Record<string, { bg: string; text: string; stroke: string }> = {
    indigo: { bg: "bg-brand-soft", text: "text-brand", stroke: "#312be5" },
    purple: { bg: "bg-brand-soft", text: "text-brand", stroke: "#312be5" },
    green: { bg: "bg-emerald-50", text: "text-emerald-600", stroke: "#10B981" },
    blue: { bg: "bg-sky-50", text: "text-sky-600", stroke: "#0EA5E9" },
    amber: { bg: "bg-amber-50", text: "text-amber-600", stroke: "#F59E0B" },
};

function MetricGrid({ stats, leadsCollected, activity = [] }: { stats: Stats; leadsCollected: number; activity?: LogEntry[] }) {
    const sentActivity = activity.filter((item) => item.status === "sent");
    const failedActivity = activity.filter((item) => item.status !== "sent");

    const metrics = [
        { label: "DMs Sent", value: stats.totalDmsSent.toLocaleString(), icon: <Send className="h-6 w-6" />, tone: "indigo", entries: sentActivity, numericValue: stats.totalDmsSent },
        { label: "Leads", value: leadsCollected.toLocaleString(), icon: <UserPlus className="h-6 w-6" />, tone: "green", entries: [] as LogEntry[], numericValue: leadsCollected },
        { label: "Followers", value: typeof stats.followers === "number" ? stats.followers.toLocaleString() : "—", icon: <Users className="h-6 w-6" />, tone: "blue", entries: [] as LogEntry[], numericValue: typeof stats.followers === "number" ? stats.followers : null, tooltip: typeof stats.followers === "number" ? undefined : "Connect Instagram to sync follower count." },
        { label: "Failed", value: stats.failedDms.toLocaleString(), icon: <AlertTriangle className="h-6 w-6" />, tone: "amber", entries: failedActivity, numericValue: stats.failedDms },
    ];

    return (
        <section data-tour="home-performance" className="overflow-visible rounded-card border border-white bg-white p-5 shadow-rest">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-[18px] font-semibold tracking-[-0.03em] text-slate-900">Performance snapshot</h2>
                    <p className="mt-0.5 text-[13px] font-semibold leading-5 text-slate-500">The numbers that matter most for your Instagram automation.</p>
                </div>
                <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" />
                    All time
                </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
                {metrics.map((metric, index) => (
                    <MetricCell
                        key={metric.label}
                        metric={metric}
                        rangeLabel="All time"
                        isLastCol={index === metrics.length - 1}
                    />
                ))}
            </div>
        </section>
    );
}

function MetricCell({
    metric,
    rangeLabel,
    isLastCol,
}: {
    metric: { label: string; value: string; icon: ReactNode; tone: string; entries: LogEntry[]; numericValue: number | null; tooltip?: string };
    rangeLabel: string;
    isLastCol: boolean;
}) {
    // Click (or Enter/Space) opens the details; blur or Escape closes. Was hover-only, which
    // keyboard and touch users could never reach.
    const [open, setOpen] = useState(false);
    const palette = tonePalette[metric.tone] ?? tonePalette.indigo;
    const trendData = useMemo(() => {
        if (typeof metric.numericValue !== "number" || metric.numericValue <= 0) return null;
        const value = metric.numericValue;
        const segments = 10;
        return Array.from({ length: segments }, (_, i) => ({
            x: i + 1,
            y: Math.max(0, Math.round((value * (i + 1)) / segments)),
        }));
    }, [metric.numericValue]);

    return (
        <div
            className={cx(
                "relative isolate p-4 transition sm:p-5",
                !isLastCol && "sm:border-r sm:border-slate-100"
            )}
        >
            <button
                type="button"
                title={metric.tooltip}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                onBlur={() => setOpen(false)}
                onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
                className="block w-full rounded-control text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
                <div className="mb-3 flex items-center justify-between">
                    <span className={cx("flex h-11 w-11 items-center justify-center rounded-control", palette.bg, palette.text)}>
                        {metric.icon}
                    </span>
                </div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-400">{metric.label}</p>
                <h3 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">{metric.value}</h3>
            </button>

            {open && (
                <div
                    className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-3 w-[300px] max-w-[calc(100vw-3rem)] -translate-x-1/2 rounded-card border border-slate-100 bg-white p-3.5 shadow-raised"
                    role="region"
                    aria-label={`${metric.label} details`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className={cx("flex h-7 w-7 items-center justify-center rounded-full", palette.bg, palette.text)}>
                                {metric.icon}
                            </span>
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">{rangeLabel}</p>
                                <p className="text-[13px] font-semibold text-slate-900">{metric.label}</p>
                            </div>
                        </div>
                        <p className="text-lg font-semibold text-slate-950">{metric.value}</p>
                    </div>

                    {/* Growth trend chart available on Pro in the Analytics tab. Hidden on home; code preserved. */}
                    {false && (
                        <div className="mt-3 h-24 w-full">
                            {trendData ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={trendData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                                        <CartesianGrid stroke="#F1F5F9" vertical={false} />
                                        <XAxis dataKey="x" tick={false} axisLine={false} tickLine={false} />
                                        <YAxis tickCount={5} tick={{ fontSize: 9, fill: "#94A3B8" }} axisLine={false} tickLine={false} width={24} />
                                        <Tooltip cursor={{ stroke: palette.stroke, strokeOpacity: 0.2 }} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                                        <Line type="monotone" dataKey="y" stroke={palette.stroke} strokeWidth={2} dot={false} />
                                    </LineChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center rounded-control bg-slate-50 text-[11px] font-bold text-slate-400">
                                    Trend history unavailable
                                </div>
                            )}
                        </div>
                    )}

                    <div className="mt-3">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">Recent</p>
                        {metric.entries.length ? (
                            <ul className="mt-1.5 space-y-1">
                                {metric.entries.slice(0, 5).map((item) => (
                                    <li key={item.id} className="flex items-center justify-between gap-2 rounded-control bg-slate-50 px-2 py-1.5 text-[11px]">
                                        <span className="min-w-0 truncate font-semibold text-slate-700">@{item.user}</span>
                                        <span className="shrink-0 font-bold text-slate-400">{item.time}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="mt-1.5 rounded-control bg-slate-50 px-2 py-2 text-center text-[11px] font-bold text-slate-400">No recent entries for this metric.</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function formatActivityCount(count: number): string {
    if (count < 0) return "0";
    if (count <= 9) return String(count);
    if (count <= 99) return `${Math.floor(count / 10) * 10}+`;
    if (count <= 999) return `${Math.floor(count / 100) * 100}+`;
    if (count <= 4999) return `${Math.floor(count / 250) * 250}+`;
    if (count <= 9999) return `${Math.floor(count / 500) * 500}+`;
    return "10k+";
}

type DockCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

const DOCK_GLIDE = { type: "spring", stiffness: 260, damping: 28 } as const;

// Viewport coords for the dock's top-left when parked in `corner`. clientWidth/Height
// exclude the scrollbar, matching what `position: fixed` lays out against.
function dockCornerPosition(corner: DockCorner, w: number, h: number) {
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const desktop = vw >= 1024; // Tailwind lg
    const margin = desktop ? 20 : 12;
    // ponytail: below lg the sticky mobile top bar is 61px tall; top corners sit under it.
    const top = desktop ? margin : 61 + margin;
    return {
        x: corner.endsWith("left") ? margin : vw - w - margin,
        y: corner.startsWith("top") ? top : vh - h - margin,
    };
}

// Permanent dock: drag it anywhere, it glides to the nearest corner (top-right by
// default; resets on refresh). Holds quick-access buttons; append new ones as
// siblings of the Activity button. Activity opens in a right-side drawer.
function QuickDock({ activity, onNavigate }: { activity: LogEntry[]; onNavigate: (tab: Tab) => void }) {
    const [open, setOpen] = useState(false);
    const [seenCount, setSeenCount] = useState(0);
    const markSeenTimer = useRef<number | null>(null);

    useEffect(() => () => {
        if (markSeenTimer.current !== null) window.clearTimeout(markSeenTimer.current);
    }, []);

    useEffect(() => {
        if (markSeenTimer.current !== null) {
            window.clearTimeout(markSeenTimer.current);
            markSeenTimer.current = null;
        }
        if (open) {
            markSeenTimer.current = window.setTimeout(() => {
                setSeenCount(activity.length);
                markSeenTimer.current = null;
            }, 2000);
        }
    }, [open, activity.length]);

    const dockRef = useRef<HTMLDivElement>(null);
    const corner = useRef<DockCorner>("top-right");
    const dragged = useRef(false);
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const reduced = useReducedMotion();

    const glideTo = useCallback((next: DockCorner, instant = false) => {
        const el = dockRef.current;
        if (!el) return;
        const pos = dockCornerPosition(next, el.offsetWidth, el.offsetHeight);
        if (instant || reduced) {
            x.set(pos.x);
            y.set(pos.y);
            return;
        }
        animate(x, pos.x, DOCK_GLIDE);
        animate(y, pos.y, DOCK_GLIDE);
    }, [x, y, reduced]);

    // Park before first paint, and re-park on resize (breakpoints change size/insets).
    useLayoutEffect(() => {
        const place = () => glideTo(corner.current, true);
        place();
        window.addEventListener("resize", place);
        return () => window.removeEventListener("resize", place);
    }, [glideTo]);

    const snapToNearestCorner = () => {
        const el = dockRef.current;
        if (!el) return;
        const cx = x.get() + el.offsetWidth / 2;
        const cy = y.get() + el.offsetHeight / 2;
        const vertical = cy < document.documentElement.clientHeight / 2 ? "top" : "bottom";
        const horizontal = cx < document.documentElement.clientWidth / 2 ? "left" : "right";
        corner.current = `${vertical}-${horizontal}`;
        glideTo(corner.current);
        // The click that ends a drag must not open the drawer; clear after it fires.
        window.setTimeout(() => { dragged.current = false; }, 0);
    };

    const unseenCount = Math.max(0, activity.length - seenCount);
    const goToInbox = () => {
        setOpen(false);
        onNavigate("inbox");
    };

    return (
        <>
            <motion.div
                ref={dockRef}
                drag
                dragMomentum={false}
                onDragStart={() => { dragged.current = true; }}
                onDragEnd={snapToNearestCorner}
                whileDrag={{ scale: 1.05 }}
                style={{ x, y, touchAction: "none" }}
                className="fixed left-0 top-0 z-40 flex cursor-grab items-center gap-1 rounded-control bg-slate-900 p-1 shadow-raised active:cursor-grabbing"
            >
                <button
                    type="button"
                    data-sm-ignore
                    onClick={() => { if (!dragged.current) setOpen((wasOpen) => !wasOpen); }}
                    aria-label="Recent activity"
                    aria-expanded={open}
                    className="relative flex h-9 items-center gap-2 rounded-control px-3 text-[12px] font-semibold text-white transition hover:bg-white/10"
                >
                    <Activity className="h-4 w-4" />
                    <span className="hidden sm:inline">Activity</span>
                    {unseenCount > 0 && (
                        <span className="absolute -right-1.5 -top-1.5 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white ring-2 ring-slate-900">
                            {formatActivityCount(unseenCount)}
                        </span>
                    )}
                </button>
            </motion.div>

            {/* Activity opens a StaggeredMenu panel; this dock button is its trigger (data-sm-ignore). */}
            <StaggeredMenu
                className="sm-activity dmg-dash"
                isFixed
                position="right"
                open={open}
                onMenuClose={() => setOpen(false)}
                colors={["rgb(var(--brand-soft))", "rgb(var(--brand))"]}
                accentColor="rgb(var(--brand))"
                displayItemNumbering={false}
                displaySocials={false}
                title={`Recent activity · ${formatActivityCount(activity.length)} events`}
                emptyLabel="No recent activity yet."
                items={activity.map((item) => ({
                    key: item.id,
                    onClick: goToInbox,
                    ariaLabel: `${item.status === "sent" ? "DM sent" : "Failed DM"} to ${item.user}`,
                    label: (
                        <>
                            <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", item.status === "sent" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600")}>
                                {item.status === "sent" ? <Send className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">{item.status === "sent" ? "DM sent" : "Failed DM"} to {item.user}</span>
                                <span className="block truncate text-[11px] font-semibold text-slate-500">Trigger: <span className="font-semibold text-slate-700">{item.trigger || item.keyword}</span></span>
                            </span>
                            <span className="shrink-0 text-[10px] font-bold text-slate-400">{item.time}</span>
                        </>
                    ),
                }))}
                footer={
                    <button
                        type="button"
                        onClick={goToInbox}
                        className="fx-btn fx-btn-dark mt-auto h-9 w-full shrink-0 rounded-control bg-slate-900 text-[12px] font-semibold text-white transition hover:bg-slate-800"
                    >
                        View inbox
                    </button>
                }
            />
        </>
    );
}

function AutomationsPage(props: {
    triggers: Trigger[];
    search: string;
    status: string;
    addingTrigger: boolean;
    newKeyword: string;
    newReply: string;
    onSearch: (value: string) => void;
    onStatus: (value: string) => void;
    onAddOpen: () => void;
    onAddCancel: () => void;
    onKeyword: (value: string) => void;
    onReply: (value: string) => void;
    onAdd: (draft?: AutomationDraft) => Promise<boolean>;
    onUpdate: (id: number, draft: AutomationDraft) => Promise<boolean>;
    onToggle: (id: number) => void;
    onDelete: (id: number) => Promise<boolean>;
    onNavigate: (tab: Tab) => void;
    onUpgrade: () => void;
    proOffer: ProOfferData;
    accountPlan: AccountPlanState;
    connected: boolean;
    instagramPosts: InstagramMedia[];
    instagramStories: InstagramMedia[];
    mediaLoading: boolean;
    onConnectAccount: () => void;
    automationCount: number;
    flows: FlowSummary[];
    onOpenFlowBuilder: (id?: string) => void;
    onToggleFlow: (id: string) => void;
    onDeleteFlow: (id: string) => Promise<boolean>;
    pending: Record<string, true>;
    run: RunPending;
    flowsLoading: boolean;
}) {
    const [creationPhase, setCreationPhase] = useState<null | "entry" | "template">(null);
    const [flowDeleteTarget, setFlowDeleteTarget] = useState<FlowSummary | null>(null);
    const [builderOpen, setBuilderOpen] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState<AutomationTemplate | null>(null);
    const [builderScratch, setBuilderScratch] = useState(false);
    const [triggerFilter, setTriggerFilter] = useState("All triggers");
    const [viewMode, setViewMode] = useState<"list" | "grid">("list");
    const [launchSuccess, setLaunchSuccess] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Trigger | null>(null);
    const automationLimitReached = !props.accountPlan.isPro && props.automationCount >= props.accountPlan.limits.automationLimit;

    // Builder sub-screens (list → entry → template → builder) appear in place, not mid-scroll.
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, [creationPhase, builderOpen]);

    const startCreation = () => {
        if (automationLimitReached) {
            props.onUpgrade();
            return;
        }
        props.onAddOpen();
        setCreationPhase("entry");
    };

    const openBuilder = (template?: AutomationTemplate, scratch = false) => {
        setSelectedTemplate(template || null);
        setBuilderScratch(scratch);
        setCreationPhase(null);
        setBuilderOpen(true);
    };

    const openExistingBuilder = (trigger: Trigger) => {
        setEditingId(trigger.id);
        openBuilder({
            title: `Auto DM for "${trigger.keyword}"`,
            description: trigger.replyMessage,
            category: "Engage audience",
            trigger: trigger.triggerType || "Post or Reel comment",
            keyword: trigger.keyword,
            replyMessage: trigger.replyMessage,
            icon: <MessageCircle className="h-5 w-5" />,
        }, false);
    };

    const closeBuilder = () => {
        setEditingId(null);
        setBuilderOpen(false);
        setSelectedTemplate(null);
        setBuilderScratch(false);
        props.onAddCancel();
    };

    const cancelCreation = () => {
        setCreationPhase(null);
        props.onAddCancel();
    };

    // Edit updates the existing automation; the builder stays open (with the error toast) if the save fails.
    const saveBuilder = async (draft: AutomationDraft) => {
        const isEdit = editingId !== null;
        const ok = isEdit ? await props.onUpdate(editingId, draft) : await props.onAdd(draft);
        if (!ok) return;
        setEditingId(null);
        setBuilderOpen(false);
        setSelectedTemplate(null);
        setBuilderScratch(false);
        props.onAddCancel();
        if (!isEdit) setLaunchSuccess(true);
    };

    const visibleTriggers = props.triggers.filter((trigger) =>
        triggerFilter === "All triggers" || (trigger.triggerType || "Post or Reel comment") === triggerFilter
    );

    if (builderOpen) {
        return (
            <AutomationBuilder
                template={selectedTemplate}
                scratch={builderScratch}
                existingAutomations={props.triggers}
                onCancel={closeBuilder}
                onSave={saveBuilder}
                accountPlan={props.accountPlan}
                onUpgrade={props.onUpgrade}
                connected={props.connected}
                instagramPosts={props.instagramPosts}
                instagramStories={props.instagramStories}
                mediaLoading={props.mediaLoading}
                onConnectAccount={props.onConnectAccount}
            />
        );
    }

    if (creationPhase === "entry") {
        return (
            <AutomationCreationEntry
                onBack={cancelCreation}
                onTemplate={() => setCreationPhase("template")}
                onScratch={() => openBuilder(undefined, true)}
                onFlow={() => { cancelCreation(); props.onOpenFlowBuilder(); }}
            />
        );
    }

    if (creationPhase === "template") {
        return (
            <AutomationTemplatePicker
                onBack={() => setCreationPhase("entry")}
                onScratch={() => openBuilder(undefined, true)}
                onSelect={(template) => openBuilder(template, false)}
                accountPlan={props.accountPlan}
                onUpgrade={props.onUpgrade}
            />
        );
    }

    const hasAutomations = props.automationCount > 0;

    return (
            <PageShell
                title="Automations"
                subtitle="Create, manage, and track your Instagram automation flows."
                tourKey="automations"
            action={<PrimaryButton onClick={startCreation}><Plus className="h-4 w-4" /> {automationLimitReached ? "Upgrade to Pro" : "New Automation"}</PrimaryButton>}
        >
            {!props.accountPlan.isPro && <AutomationMiniUpgradeStrip onUpgrade={props.onUpgrade} proOffer={props.proOffer} />}
            {automationLimitReached && (
                <div className="rounded-card border border-amber-100 bg-amber-50/70 px-4 py-3 text-sm font-bold text-amber-800">
                    You’ve reached your Starter automation limit. Upgrade to Pro to create more.
                </div>
            )}

            <section className="rounded-card border border-white bg-white p-3.5 shadow-raised">
                <div className="grid gap-3 xl:grid-cols-[minmax(240px,1fr)_180px_160px_auto] xl:items-center">
                    <SearchBox value={props.search} onChange={props.onSearch} placeholder="Search automations..." />
                    <SelectBox value={triggerFilter} onChange={setTriggerFilter} options={["All triggers", "Post or Reel comment", "DM keyword", "Story reply", "Live comment"]} />
                    <SelectBox value={props.status} onChange={props.onStatus} options={["all", "live", "paused"]} />
                    <div className="flex rounded-control border border-slate-200 bg-slate-50 p-1">
                        {[
                            { key: "list" as const, label: "List", icon: <FileText className="h-3.5 w-3.5" /> },
                            { key: "grid" as const, label: "Grid", icon: <LayoutGrid className="h-3.5 w-3.5" /> },
                        ].map((item) => (
                            <button
                                key={item.key}
                                onClick={() => setViewMode(item.key)}
                                className={cx(
                                    "inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-xs font-semibold transition",
                                    viewMode === item.key ? "bg-white text-slate-900 shadow-rest" : "text-slate-500 hover:text-slate-900"
                                )}
                            >
                                {item.icon}
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {props.flowsLoading ? (
                <Panel title="Visual flows">
                    <div className="space-y-2.5" role="status" aria-label="Loading visual flows">
                        {[0, 1].map((index) => <div key={index} className="dmgenie-shimmer h-16 rounded-card" />)}
                    </div>
                </Panel>
            ) : props.flows.length > 0 && (
                <Panel
                    title="Visual flows"
                    action={<button onClick={() => props.onOpenFlowBuilder()} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand transition hover:text-brand-hover"><Plus className="h-3.5 w-3.5" /> New flow</button>}
                >
                    <div className="space-y-2.5">
                        {props.flows.map((flow) => (
                            <div key={flow.id} className="flex items-center gap-3 rounded-card border border-slate-100 bg-white p-3 shadow-rest transition hover:border-brand/20">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-brand text-white">
                                    <Workflow className="h-5 w-5" />
                                </span>
                                <button onClick={() => props.onOpenFlowBuilder(flow.id)} className="min-w-0 flex-1 text-left">
                                    <p className="truncate text-sm font-semibold text-slate-900">{flow.name}</p>
                                    <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">
                                        {flow.triggerType || "No trigger"} · {flow.nodeCount} block{flow.nodeCount === 1 ? "" : "s"}
                                    </p>
                                </button>
                                <span className={cx("hidden rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide sm:inline-flex", flow.enabled ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500")}>
                                    {flow.enabled ? "Live" : "Draft"}
                                </span>
                                <ToggleSwitch active={flow.enabled} onClick={() => props.onToggleFlow(flow.id)} label="Toggle flow" disabled={Boolean(props.pending[`flow-${flow.id}`])} />
                                <button onClick={() => props.onOpenFlowBuilder(flow.id)} className="flex h-9 w-9 items-center justify-center rounded-control text-slate-500 transition hover:bg-slate-50 hover:text-slate-900" aria-label="Edit flow">
                                    <PenLine className="h-4 w-4" />
                                </button>
                                <button onClick={() => setFlowDeleteTarget(flow)} className="flex h-9 w-9 items-center justify-center rounded-control text-slate-500 transition hover:bg-rose-50 hover:text-rose-600" aria-label="Delete flow">
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                </Panel>
            )}

            {flowDeleteTarget && (
                <ModalShell onClose={() => setFlowDeleteTarget(null)}>
                    <div className="text-center">
                        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                            <Trash2 className="h-6 w-6" />
                        </span>
                        <h3 className="mt-4 text-lg font-semibold text-slate-900">Delete “{flowDeleteTarget.name}”?</h3>
                        <p className="mt-1.5 text-sm font-semibold text-slate-500">This removes the flow and its steps. This can’t be undone.</p>
                        <div className="mt-5 flex gap-2.5">
                            <button
                                onClick={() => setFlowDeleteTarget(null)}
                                className="flex flex-1 items-center justify-center rounded-control border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => { if (await props.onDeleteFlow(flowDeleteTarget.id)) setFlowDeleteTarget(null); }}
                                disabled={Boolean(props.pending[`flowdel-${flowDeleteTarget.id}`])}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-control bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70"
                            >
                                {props.pending[`flowdel-${flowDeleteTarget.id}`] ? <><RefreshCw className="h-4 w-4 animate-spin" /> Deleting...</> : <><Trash2 className="h-4 w-4" /> Delete flow</>}
                            </button>
                        </div>
                    </div>
                </ModalShell>
            )}

            <Panel title="Workflows" action={<button onClick={startCreation} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand transition hover:text-brand-hover"><Plus className="h-3.5 w-3.5" /> New flow</button>}>
                {!hasAutomations ? (
                    <EmptyState icon={<Bot className="h-6 w-6" />} title="Create your first automation" copy="Turn Instagram comments, story replies, and DMs into automatic conversations. Pick a template or start from scratch." action="Create your first automation" onAction={startCreation} />
                ) : visibleTriggers.length ? (
                    viewMode === "list" ? (
                        <div className="space-y-2.5">
                            {visibleTriggers.map((trigger, index) => (
                                <AutomationListRow
                                    key={trigger.id}
                                    trigger={trigger}
                                    index={index}
                                    onToggle={() => props.onToggle(trigger.id)}
                                    onEdit={() => openExistingBuilder(trigger)}
                                    onDuplicate={() => props.run(`dup-${trigger.id}`, () => props.onAdd({ keyword: `${trigger.keyword}-copy`, replyMessage: trigger.replyMessage, triggerType: trigger.triggerType }))}
                                    busyToggle={Boolean(props.pending[`trigger-${trigger.id}`])}
                                    busyDuplicate={Boolean(props.pending[`dup-${trigger.id}`])}
                                    onAnalytics={() => props.onNavigate("analytics")}
                                    onDelete={() => setDeleteTarget(trigger)}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {visibleTriggers.map((trigger, index) => (
                                <AutomationGridCard
                                    key={trigger.id}
                                    trigger={trigger}
                                    index={index}
                                    onToggle={() => props.onToggle(trigger.id)}
                                    onEdit={() => openExistingBuilder(trigger)}
                                    onDuplicate={() => props.run(`dup-${trigger.id}`, () => props.onAdd({ keyword: `${trigger.keyword}-copy`, replyMessage: trigger.replyMessage, triggerType: trigger.triggerType }))}
                                    busyToggle={Boolean(props.pending[`trigger-${trigger.id}`])}
                                    busyDuplicate={Boolean(props.pending[`dup-${trigger.id}`])}
                                    onAnalytics={() => props.onNavigate("analytics")}
                                />
                            ))}
                        </div>
                    )
                ) : (
                    <EmptyState icon={<Search className="h-6 w-6" />} title="No automations match your search" copy="No automations match your current search or filters. Try a different keyword or reset the filters." action="Clear search & filters" onAction={() => { props.onSearch(""); props.onStatus("all"); setTriggerFilter("All triggers"); }} />
                )}
            </Panel>

            {launchSuccess && <AutomationSuccessModal onClose={() => setLaunchSuccess(false)} />}
            {deleteTarget && (
                <ConfirmAutomationDeleteModal
                    trigger={deleteTarget}
                    busy={Boolean(props.pending[`delete-${deleteTarget.id}`])}
                    onCancel={() => setDeleteTarget(null)}
                    onConfirm={async () => {
                        if (await props.onDelete(deleteTarget.id)) setDeleteTarget(null);
                    }}
                />
            )}
        </PageShell>
    );
}

function AutomationCreationEntry({ onBack, onTemplate, onScratch, onFlow }: { onBack: () => void; onTemplate: () => void; onScratch: () => void; onFlow: () => void }) {
    return (
        <div className="animate-fade-up space-y-5">
            <div className="flex items-center gap-3">
                <button onClick={onBack} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50">
                    <ArrowRight className="h-4 w-4 rotate-180" />
                </button>
                <div>
                    <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">Create a new automation</h1>
                    <p className="mt-1 text-sm font-semibold text-slate-500">How would you like to start?</p>
                </div>
            </div>

            <button
                onClick={onFlow}
                className="group flex w-full items-center gap-4 rounded-card border border-brand/20 bg-brand-soft p-6 text-left transition"
            >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-brand text-white">
                    <Workflow className="h-7 w-7" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                        <h2 className="text-xl font-semibold text-slate-900">Visual flow builder</h2>
                        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand ring-1 ring-brand/20">New</span>
                    </span>
                    <p className="mt-1 text-sm font-semibold leading-6 text-slate-500">Design multi-step conversations on a canvas — messages, buttons, conditions and delays. The most powerful way to build.</p>
                </span>
                <ArrowRight className="hidden h-5 w-5 shrink-0 text-brand transition group-hover:translate-x-0.5 sm:block" />
            </button>

            <div className="grid gap-4 sm:grid-cols-2">
                <button
                    onClick={onTemplate}
                    className="group flex flex-col items-start rounded-card border border-slate-100 bg-white p-6 text-left shadow-raised transition hover:border-brand/40"
                >
                    <span className="flex h-14 w-14 items-center justify-center rounded-card bg-brand-soft text-brand">
                        <LayoutGrid className="h-7 w-7" />
                    </span>
                    <h2 className="mt-5 text-xl font-semibold text-slate-900">Use a template</h2>
                    <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">Pick a ready-made setup and we will fill in the details for you. Best if you are just getting started.</p>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                        Browse templates <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </span>
                </button>

                <button
                    onClick={onScratch}
                    className="group flex flex-col items-start rounded-card border border-slate-100 bg-white p-6 text-left shadow-raised transition hover:border-brand/40"
                >
                    <span className="flex h-14 w-14 items-center justify-center rounded-card bg-slate-100 text-slate-900">
                        <Wand2 className="h-7 w-7" />
                    </span>
                    <h2 className="mt-5 text-xl font-semibold text-slate-900">Start from scratch</h2>
                    <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">Build your automation step by step with a blank setup. Best if you know exactly what you want.</p>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                        Start building <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </span>
                </button>
            </div>
        </div>
    );
}

function AutomationTemplatePicker({
    onBack,
    onScratch,
    onSelect,
    accountPlan,
    onUpgrade,
}: {
    onBack: () => void;
    onScratch: () => void;
    onSelect: (template: AutomationTemplate) => void;
    accountPlan: AccountPlanState;
    onUpgrade: () => void;
}) {
    const [query, setQuery] = useState("");
    const isProTemplate = (template: AutomationTemplate) => Boolean(templateRequiredFeature(template)) || template.badge === "Pro";
    const matches = automationTemplates.filter((template) =>
        `${template.title} ${template.description} ${template.trigger} ${template.category}`.toLowerCase().includes(query.toLowerCase())
    );
    const freeTemplates = matches.filter((template) => !isProTemplate(template));
    const proTemplates = matches.filter((template) => isProTemplate(template));

    return (
        <div className="animate-fade-up space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <button onClick={onBack} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50">
                        <ArrowRight className="h-4 w-4 rotate-180" />
                    </button>
                    <div>
                        <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">Choose a template</h1>
                        <p className="mt-1 text-sm font-semibold text-slate-500">Pick a starting point. You can change everything later.</p>
                    </div>
                </div>
                <SecondaryButton onClick={onScratch}><Wand2 className="h-4 w-4" /> Start from scratch</SecondaryButton>
            </div>

            <SearchBox value={query} onChange={setQuery} placeholder="Search templates..." />

            {matches.length === 0 ? (
                <div className="rounded-card border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                    <p className="text-sm font-semibold text-slate-900">No templates match your search</p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">Try another keyword, or start from scratch.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {freeTemplates.length > 0 && (
                        <div>
                            <div className="mb-3 flex items-center gap-2">
                                <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-400">Free templates</h2>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{freeTemplates.length}</span>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {freeTemplates.map((template) => (
                                    <TemplateCard key={template.title} template={template} accountPlan={accountPlan} onSelect={onSelect} onUpgrade={onUpgrade} />
                                ))}
                            </div>
                        </div>
                    )}
                    {proTemplates.length > 0 && (
                        <div>
                            <div className="mb-3 flex items-center gap-2">
                                <Crown className={cx("h-4 w-4", goldCrownCls)} />
                                <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-brand">Pro templates</h2>
                                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand ring-1 ring-brand/20">{proTemplates.length}</span>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {proTemplates.map((template) => (
                                    <TemplateCard key={template.title} template={template} accountPlan={accountPlan} onSelect={onSelect} onUpgrade={onUpgrade} />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function ConfirmAutomationDeleteModal({ trigger, busy, onCancel, onConfirm }: { trigger: Trigger; busy?: boolean; onCancel: () => void; onConfirm: () => void }) {
    return (
        <ModalShell onClose={onCancel}>
            <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                    <Trash2 className="h-6 w-6" />
                </span>
                <h2 className="mt-5 text-2xl font-semibold text-slate-900">Delete automation?</h2>
                <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-6 text-slate-500">
                    Auto DM for “{trigger.keyword}” will stop replying and be deleted. This can’t be undone.
                </p>
                <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
                    <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
                    <button onClick={onConfirm} className="inline-flex h-11 items-center justify-center gap-2 rounded-control bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70" disabled={busy} aria-busy={busy || undefined}>
                        {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} {busy ? "Deleting..." : "Delete"}
                    </button>
                </div>
            </div>
        </ModalShell>
    );
}

function ConfirmInstagramDisconnectModal({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void | Promise<void> }) {
    // Stays open until the request finishes; the parent closes it only on success.
    const [busy, setBusy] = useState(false);
    const confirm = async () => {
        setBusy(true);
        try { await onConfirm(); } finally { setBusy(false); }
    };
    return (
        <ModalShell onClose={onCancel}>
            <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                    <Instagram className="h-6 w-6" />
                </span>
                <h2 className="mt-5 text-2xl font-semibold text-slate-900">Disconnect Instagram?</h2>
                <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-6 text-slate-500">
                    DM-GENIE will stop sending automation messages until you reconnect this Instagram account.
                </p>
                <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
                    <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
                    <button onClick={confirm} disabled={busy} aria-busy={busy || undefined} className="inline-flex h-11 items-center justify-center gap-2 rounded-control bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70">
                        {busy ? "Disconnecting..." : "Disconnect"}
                    </button>
                </div>
            </div>
        </ModalShell>
    );
}

function UpgradeModal({ proOffer, onClose, onUpgrade, busy }: { proOffer: ProOfferData; onClose: () => void; onUpgrade: () => void; busy?: boolean }) {
    const isPaymentPending = proOffer.reason.toLowerCase().includes("payment pending");
    const proFeatures = [
        "20,000 DMs / month (20x Starter limit)",
        "Unlimited contacts & automations",
        "AI-varied comment replies (Gemini) to avoid spam flags",
        "Lead generation & Follow-up sequences",
        "Advanced analytics & CSV exports",
        "Priority support",
    ];
    return (
        <ModalShell onClose={onClose}>
            <div className="text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-card bg-brand-soft text-brand ring-1 ring-brand/20">
                    <Crown className="h-8 w-8" />
                </span>
                <h2 className="mt-5 text-2xl font-semibold text-slate-900">Unlock Pro</h2>
                <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-6 text-slate-500">
                    Scale your Instagram automations without limits or spam flags.
                </p>
                <ul className="mx-auto mt-4 max-w-md space-y-2 rounded-card border border-slate-200/80 bg-slate-50/70 p-3.5 text-left">
                    {proFeatures.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-xs font-bold text-slate-700">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
                <div className="mx-auto mt-4 max-w-md rounded-card border border-amber-100 bg-amber-50/70 p-3 text-left">
                    <p className="text-sm font-semibold text-slate-900">{isPaymentPending ? "Payment pending" : proOffer.eligible ? `Start Pro for ${formatPrice(proOffer.currency, proOffer.amount)}` : "Upgrade to Pro"}</p>
                    <p className="mt-1 text-xs font-bold leading-5 text-slate-500">
                        {isPaymentPending ? "Complete payment to unlock Pro features." : proOffer.eligible ? `First month only. Then ${formatPrice(proOffer.currency, proOffer.renewalMonthly)}/month.` : "Unlock higher DM limits, AI anti-spam replies, and Pro workflows."}
                    </p>
                </div>
                <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
                    <SecondaryButton onClick={onClose}>Maybe later</SecondaryButton>
                    <button
                        onClick={onUpgrade}
                        disabled={busy}
                        aria-busy={busy || undefined}
                        className={cx("inline-flex h-11 items-center justify-center gap-2 rounded-control px-5 text-sm font-semibold disabled:cursor-wait disabled:opacity-70", goldCtaCls)}
                    >
                        {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Crown className={cx("h-4 w-4", goldCrownCls)} />}
                        {busy ? "Opening checkout..." : isPaymentPending ? "Complete payment" : proOffer.eligible ? `Start Pro for ${formatPrice(proOffer.currency, proOffer.amount)}` : "Upgrade to Pro"}
                    </button>
                </div>
            </div>
        </ModalShell>
    );
}

function AutomationMiniUpgradeStrip({ onUpgrade, proOffer }: { onUpgrade: () => void; proOffer: ProOfferData }) {
    const isPaymentPending = proOffer.reason.toLowerCase().includes("payment pending");
    return (
        <section className="rounded-card border border-brand/25 bg-brand-soft/60 p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-white text-brand shadow-rest ring-1 ring-brand/20">
                        <Crown className="h-5 w-5" />
                    </span>
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">Unlock Pro Power</h2>
                        <p className="text-xs font-semibold text-brand">{isPaymentPending ? "Payment pending. Complete payment to unlock Pro." : proOffer.eligible ? `First month only. Then ${formatPrice(proOffer.currency, proOffer.renewalMonthly)}/month.` : "Get 20,000 DMs, exports, and advanced analytics."}</p>
                    </div>
                </div>
                <button onClick={onUpgrade} className={cx("inline-flex h-9 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold", goldCtaCls)}>
                    <Crown className={cx("h-3.5 w-3.5", goldCrownCls)} />
                    {isPaymentPending ? "Complete payment" : proOffer.eligible ? `Start Pro for ${formatPrice(proOffer.currency, proOffer.amount)}` : "Upgrade to Pro"}
                </button>
            </div>
        </section>
    );
}

function AutomationListRow({
    trigger,
    index,
    onToggle,
    onEdit,
    onDuplicate,
    onAnalytics,
    onDelete,
    busyToggle,
    busyDuplicate,
}: {
    trigger: Trigger;
    index: number;
    onToggle: () => void;
    onEdit: () => void;
    onDuplicate: () => void;
    onAnalytics: () => void;
    onDelete: () => void;
    busyToggle?: boolean;
    busyDuplicate?: boolean;
}) {
    const dms = safeNumber(trigger.dmsSent);
    const modifiedLabel = trigger.modifiedAt ? new Date(trigger.modifiedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "Unknown";

    return (
        <div className="grid gap-3 rounded-card border border-slate-100 bg-white p-3.5 shadow-rest transition hover:border-brand/15 xl:grid-cols-[minmax(280px,1.4fr)_140px_120px_78px_84px_92px_auto] xl:items-center">
            <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand ring-1 ring-brand/15">
                    <MessageCircle className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900">Auto DM for "{trigger.keyword}"</h3>
                    <p className="mt-1 truncate text-xs font-semibold text-slate-500">{trigger.replyMessage}</p>
                </div>
            </div>
            <AutomationDataPill label="Trigger" value={trigger.triggerType || "Comment keyword"} />
            <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">Keywords</p>
                <div className="mt-1 flex min-w-0 flex-wrap gap-1.5">
                    <span className="rounded-full bg-brand-soft px-2 py-1 text-[10px] font-semibold text-brand ring-1 ring-brand/15">+{trigger.keyword}</span>
                </div>
            </div>
            <AutomationDataPill label="DMs" value={dms.toLocaleString()} />
            <StatusBadge status={trigger.enabled ? "Live" : "Paused"} />
            <span className="text-xs font-bold text-slate-500">{modifiedLabel}</span>
            <div className="flex justify-end gap-1.5">
                <IconButton title={trigger.enabled ? "Pause automation" : "Resume automation"} onClick={onToggle} loading={busyToggle}>{trigger.enabled ? <Pause className="h-4 w-4" /> : <Power className="h-4 w-4" />}</IconButton>
                <IconButton title="Edit automation" onClick={onEdit}><PenLine className="h-4 w-4" /></IconButton>
                <IconButton title="Duplicate automation" onClick={onDuplicate} loading={busyDuplicate}><ClipboardList className="h-4 w-4" /></IconButton>
                <IconButton title="View analytics" onClick={onAnalytics}><BarChart3 className="h-4 w-4" /></IconButton>
                <IconButton title="Delete automation" danger onClick={onDelete}><Trash2 className="h-4 w-4" /></IconButton>
            </div>
        </div>
    );
}

function AutomationGridCard({
    trigger,
    index,
    onToggle,
    onEdit,
    onDuplicate,
    onAnalytics,
    busyToggle,
    busyDuplicate,
}: {
    trigger: Trigger;
    index: number;
    onToggle: () => void;
    onEdit: () => void;
    onDuplicate: () => void;
    onAnalytics: () => void;
    busyToggle?: boolean;
    busyDuplicate?: boolean;
}) {
    const dms = safeNumber(trigger.dmsSent);

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onEdit}
            onKeyDown={(event) => event.key === "Enter" && onEdit()}
            className="group flex min-h-[178px] flex-col rounded-card border border-slate-100 bg-white p-4 text-left shadow-rest transition hover:border-brand/15"
        >
            <div className="mb-3 flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-brand-soft text-brand">
                    <MessageCircle className="h-5 w-5" />
                </span>
                <StatusBadge status={trigger.enabled ? "Live" : "Paused"} />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Auto DM for "{trigger.keyword}"</h3>
            <p className="mt-1.5 line-clamp-2 text-xs font-semibold leading-5 text-slate-500">{trigger.replyMessage}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-brand-soft px-2 py-1 text-[10px] font-semibold text-brand ring-1 ring-brand/15">+{trigger.keyword}</span>
                <span className="rounded-full bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-100">{trigger.triggerType || "Comment keyword"}</span>
            </div>
            <div className="mt-auto grid grid-cols-1 gap-2 border-t border-slate-100 pt-3">
                <AutomationDataPill label="DMs" value={dms.toLocaleString()} />
            </div>
            <div className="mt-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-brand">Edit flow</span>
                <div className="flex gap-1">
                    <button onClick={(event) => { event.stopPropagation(); onAnalytics(); }} className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100">Analytics</button>
                    <button onClick={(event) => { event.stopPropagation(); onDuplicate(); }} disabled={busyDuplicate} className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60">{busyDuplicate ? "Duplicating..." : "Duplicate"}</button>
                    <button onClick={(event) => { event.stopPropagation(); onToggle(); }} disabled={busyToggle} className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60">
                        {busyToggle ? "Saving..." : trigger.enabled ? "Pause" : "Resume"}
                    </button>
                </div>
            </div>
        </div>
    );
}

function AutomationDataPill({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
    return (
        <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <p className={cx("mt-0.5 truncate text-xs font-semibold", muted ? "text-slate-500" : "text-slate-900")}>{value}</p>
        </div>
    );
}

function TemplateCard({ template, accountPlan, onSelect, onUpgrade }: { template: AutomationTemplate; accountPlan: AccountPlanState; onSelect: (template: AutomationTemplate) => void; onUpgrade: () => void }) {
    const isAdvanced = template.badge === "Pro";
    const requiredFeature = templateRequiredFeature(template);
    const locked = Boolean(requiredFeature && !accountPlan.featureAccess[requiredFeature]);

    return (
        <button
            key={template.title}
            onClick={() => locked ? onUpgrade() : onSelect(template)}
            className={cx(
                "group relative rounded-card border bg-white p-4 text-left shadow-rest transition hover:border-brand/15",
                isAdvanced ? "border-brand/20 bg-brand-soft/40" : "border-slate-100"
            )}
        >
            <div className="mb-3 flex items-start justify-between gap-3">
                <span className={cx("flex h-10 w-10 items-center justify-center rounded-control", isAdvanced ? "bg-brand-soft text-brand" : "bg-brand-soft text-brand")}>{template.icon}</span>
                <div className="flex gap-1.5">
                    {template.badge && <SmallBadge label={isAdvanced ? "Advanced" : template.badge} tone={isAdvanced ? "gold" : "purple"} />}
                    {locked && <SmallBadge label="Pro" tone="gold" />}
                </div>
            </div>
            <h3 className="text-sm font-semibold text-slate-900">{template.title}</h3>
            <p className="mt-1.5 line-clamp-2 text-xs font-semibold leading-5 text-slate-500">{template.description}</p>
            {locked && <p className="mt-2 text-[11px] font-bold text-brand">Upgrade to Pro to use this template.</p>}
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500">{template.trigger}</span>
                {locked ? <Lock className="h-4 w-4 text-brand" /> : <ArrowRight className="h-4 w-4 text-brand transition group-hover:translate-x-0.5" />}
            </div>
        </button>
    );
}

function templateRequiredFeature(template: AutomationTemplate): keyof FeatureAccess | undefined {
    if (template.category === "Collect leads") return "leadGen";
    if (template.category === "Grow followers") return "growFollowers";
    if (template.trigger === "DM keyword") return "autoReply";
    return undefined;
}

function AutomationBuilder({
    template,
    scratch = false,
    existingAutomations = [],
    onCancel,
    onSave,
    accountPlan,
    onUpgrade,
    connected,
    instagramPosts,
    instagramStories,
    mediaLoading,
    onConnectAccount,
}: {
    template: AutomationTemplate | null;
    scratch?: boolean;
    existingAutomations?: Trigger[];
    onCancel: () => void;
    onSave: (draft: AutomationDraft) => void | Promise<void>;
    accountPlan: AccountPlanState;
    onUpgrade: () => void;
    connected: boolean;
    instagramPosts: InstagramMedia[];
    instagramStories: InstagramMedia[];
    mediaLoading: boolean;
    onConnectAccount: () => void;
}) {
    const [automationName, setAutomationName] = useState(template?.title || (scratch ? "My automation" : "Auto DM from comments"));
    const [triggerType, setTriggerType] = useState(template ? (template.trigger || "Post or Reel comment") : (scratch ? "" : "Post or Reel comment"));
    const [changingTrigger, setChangingTrigger] = useState(scratch && !template);
    const [selectedPosts, setSelectedPosts] = useState<string[]>(["All posts & reels"]);
    const [selectedStories, setSelectedStories] = useState<string[]>([]);
    const [contentModalOpen, setContentModalOpen] = useState(false);
    const [contentVisibleCount, setContentVisibleCount] = useState(3);
    const [storyReplyMode, setStoryReplyMode] = useState("Specific keyword in story reply");
    const [liveCommentMode, setLiveCommentMode] = useState("Specific live comment keyword");
    const [keywords, setKeywords] = useState<string[]>(() => scratch ? [] : Array.from(new Set([normalizeKeyword(template?.keyword || "link"), "send", "price"].filter(Boolean))));
    const [anyKeyword, setAnyKeyword] = useState(false);
    const [welcomeEnabled, setWelcomeEnabled] = useState(true);
    const [welcomeDm, setWelcomeDm] = useState("Hey @username, thanks for commenting.");
    const [finalDm, setFinalDm] = useState(scratch ? "" : (template?.replyMessage || "Here is the link you asked for."));
    const [linkEnabled, setLinkEnabled] = useState(true);
    const [buttonText, setButtonText] = useState("Open Link");
    const [linkUrl, setLinkUrl] = useState(scratch ? "" : "https://dmgennie.in/guide");
    const [commentReplies, setCommentReplies] = useState<string[]>(scratch ? [] : defaultCommentReplies);
    const [failedProtocolEnabled, setFailedProtocolEnabled] = useState(true);
    const [failedMessages, setFailedMessages] = useState<string[]>(defaultFailedMessages);
    const [storyExpirationEnabled, setStoryExpirationEnabled] = useState(true);
    const [reTriggerEnabled, setReTriggerEnabled] = useState(false);
    const [responseModalOpen, setResponseModalOpen] = useState(false);
    const [duplicateWarning, setDuplicateWarning] = useState<{ title: string; onContinue: () => void; onCancel?: () => void } | null>(null);
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [askFollowFirst, setAskFollowFirst] = useState(false);
    const [askEmailFirst, setAskEmailFirst] = useState(scratch ? false : template?.category === "Collect leads");
    const [followUpEnabled, setFollowUpEnabled] = useState(false);
    const [followUpMessage, setFollowUpMessage] = useState("Just checking in. Did you get the guide?");
    const [responses, setResponses] = useState<ResponseConfig[]>([]);
    const finalDmRef = useRef<HTMLTextAreaElement | null>(null);

    const isPro = accountPlan.isPro;
    const hasTrigger = triggerType !== "";
    const primaryKeyword = keywords[0] || "link";
    // "All posts & reels" sentinel entry, prepended to the real fetched posts.
    const allPostsOption = fallbackInstagramMedia[0];
    const postPool = useMemo<InstagramMedia[]>(() => [allPostsOption, ...instagramPosts], [allPostsOption, instagramPosts]);
    const storyPool = instagramStories;
    const hasPosts = instagramPosts.length > 0;
    const hasStories = instagramStories.length > 0;
    const selectedMedia = postPool.find((media) => media.title === (selectedPosts[0] || "All posts & reels")) || allPostsOption;
    const selectedStoryMedia = storyPool.find((story) => story.title === selectedStories[0]) || storyPool[0] || allPostsOption;
    const contentSource = triggerType === "Live comment" ? "live" : triggerType === "Story reply" ? "story" : triggerType === "DM keyword" ? "dm" : triggerType === "Post or Reel comment" ? "post" : "";
    const safeWelcomeDm = welcomeDm.trim() || "Hey @username, thanks for commenting.";
    const safeFinalDm = finalDm.trim() || "Hey @username, here is the link you asked for.";
    const keywordText = anyKeyword ? "Any keyword" : keywords.length ? keywords.map((item) => `+${item}`).join(", ") : "No keywords yet";
    const keywordRequired = hasTrigger && (contentSource === "post" || contentSource === "dm" || (contentSource === "story" && storyReplyMode === "Specific keyword in story reply") || (contentSource === "live" && liveCommentMode === "Specific live comment keyword"));
    const showsCommentReplies = hasTrigger && (contentSource === "post" || contentSource === "live");
    const selectedContentTitles = contentSource === "story" ? selectedStories : selectedPosts;
    const previewContextMedia = contentSource === "story" ? selectedStoryMedia : selectedMedia;

    const occupiedKeywords = useMemo(() => new Set(existingAutomations.map((automation) => automation.keyword.toLowerCase())), [existingAutomations]);
    const impliedKeyword = (text: string) => {
        const match = text.match(/\b[A-Z]{3,}\b/);
        return match ? match[0].toLowerCase() : "";
    };
    const mediaIsOccupied = (media: InstagramMedia) => media.id !== "all" && occupiedKeywords.has(impliedKeyword(media.caption));
    const storyIsOccupied = (story: InstagramMedia) => occupiedKeywords.has(impliedKeyword(story.caption));

    const triggerOptions = [
        { type: "Post or Reel comment", title: "Comment on a post or reel", copy: "Reply when someone comments a keyword on your post or reel.", icon: <MessageCircle className="h-5 w-5" />, pro: false },
        { type: "Story reply", title: "Story reply", copy: "Reply when someone responds to your story.", icon: <MessageSquare className="h-5 w-5" />, pro: false },
        { type: "Live comment", title: "Live comment", copy: "Reply to keywords during your Instagram Live.", icon: <Radio className="h-5 w-5" />, pro: false },
        { type: "DM keyword", title: "DM keyword", copy: "Start a flow when someone sends a keyword in your DMs.", icon: <KeyRound className="h-5 w-5" />, pro: !accountPlan.featureAccess.autoReply },
    ];
    const activeTrigger = triggerOptions.find((option) => option.type === triggerType) || triggerOptions[0];

    const addKeyword = (keyword: string) => {
        const cleanKeyword = normalizeKeyword(keyword);
        if (!cleanKeyword) return;
        setValidationErrors((prev) => { const next = { ...prev }; delete next.keywords; return next; });
        setKeywords((prev) => prev.some((item) => item.toLowerCase() === cleanKeyword) ? prev : [...prev, cleanKeyword]);
    };
    const removeKeyword = (keyword: string) => setKeywords((prev) => prev.filter((item) => item !== keyword));
    const showBuilderToast = notify;
    const requireBuilderFeature = (feature: keyof FeatureAccess, message: string) => {
        if (accountPlan.featureAccess[feature]) return true;
        showBuilderToast(message);
        onUpgrade();
        return false;
    };
    const toggleAskFollowFirst = () => {
        if (!requireBuilderFeature("askForFollow", "Upgrade to Pro to unlock Ask For Follow.")) return;
        setAskFollowFirst((current) => {
            const next = !current;
            showBuilderToast(next ? "Follow request enabled" : "Follow request disabled");
            return next;
        });
    };
    const toggleAskEmailFirst = () => {
        if (!requireBuilderFeature("leadGen", "Upgrade to Pro to unlock Lead Gen.")) return;
        setAskEmailFirst((current) => {
            const next = !current;
            showBuilderToast(next ? "Email capture enabled" : "Email capture disabled");
            return next;
        });
    };
    const toggleFollowUp = () => {
        if (!requireBuilderFeature("autoReply", "Upgrade to Pro to unlock this feature.")) return;
        setFollowUpEnabled((current) => {
            const next = !current;
            showBuilderToast(next ? "Follow-up message enabled" : "Follow-up message disabled");
            return next;
        });
    };
    const toggleReTrigger = () => {
        if (!requireBuilderFeature("reTrigger", "Upgrade to Pro to unlock Re-trigger.")) return;
        setReTriggerEnabled((current) => {
            const next = !current;
            showBuilderToast(next ? "Re-trigger enabled" : "Re-trigger disabled");
            return next;
        });
    };

    const chooseTrigger = (type: string) => {
        if (type === "DM keyword" && !requireBuilderFeature("autoReply", "Upgrade to Pro to unlock DM keyword automations.")) return;
        setTriggerType(type);
        setChangingTrigger(false);
        setValidationErrors({});
    };

    const applyContentSelection = (titles: string[]) => {
        if (contentSource === "story") setSelectedStories(titles);
        else setSelectedPosts(titles.length ? titles : ["All posts & reels"]);
        setContentVisibleCount(3);
        setValidationErrors((prev) => { const next = { ...prev }; delete next.content; return next; });
    };
    const confirmContentSelection = (titles: string[]) => {
        const pool = contentSource === "story" ? storyPool : postPool;
        const occupied = titles
            .map((title) => pool.find((media) => media.title === title))
            .filter((media): media is InstagramMedia => Boolean(media))
            .filter((media) => (contentSource === "story" ? storyIsOccupied(media) : mediaIsOccupied(media)));
        setContentModalOpen(false);
        if (occupied.length) {
            setDuplicateWarning({
                title: occupied.map((media) => media.title).join(", "),
                onContinue: () => { applyContentSelection(titles); setDuplicateWarning(null); },
                onCancel: () => { setDuplicateWarning(null); setContentModalOpen(true); },
            });
            return;
        }
        applyContentSelection(titles);
    };
    const removeSelectedContent = (title: string) => {
        if (contentSource === "story") setSelectedStories((prev) => prev.filter((item) => item !== title));
        else setSelectedPosts((prev) => prev.filter((item) => item !== title));
    };

    const insertFinalToken = (token: string) => {
        const textarea = finalDmRef.current;
        if (!textarea) {
            setFinalDm((current) => `${current}${current ? " " : ""}${token}`);
            return;
        }

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const next = `${finalDm.slice(0, start)}${token}${finalDm.slice(end)}`;
        setFinalDm(next);
        window.requestAnimationFrame(() => {
            textarea.focus();
            textarea.setSelectionRange(start + token.length, start + token.length);
        });
    };

    const computeErrors = () => {
        const errors: Record<string, string> = {};
        if (!triggerType) errors.trigger = "Choose a trigger.";
        if (!automationName.trim()) errors.name = "Name your automation.";
        if (contentSource === "post" && selectedPosts.length === 0) errors.content = "Choose a post or reel.";
        if (contentSource === "story" && selectedStories.length === 0) errors.content = "Choose a story.";
        if (keywordRequired && !anyKeyword && keywords.length === 0) errors.keywords = "Add at least one keyword or turn on Any keyword.";
        if (!finalDm.trim()) errors.message = "Write the main DM message.";
        if (linkEnabled) {
            if (!buttonText.trim()) errors.link = "Add button text for your link.";
            else if (!linkUrl.trim() || !isValidHttpUrl(linkUrl)) errors.link = "Enter a valid link starting with https://";
        }
        return errors;
    };
    const errorSectionLabels: Record<string, string> = {
        trigger: "Trigger",
        name: "Automation name",
        content: "Content selection",
        keywords: "Keywords",
        message: "Main DM message",
        link: "Link button",
    };
    const currentErrors = computeErrors();
    const showValidationToast = (errors: Record<string, string>) => toast.error("A few things need attention", {
        description: `Please complete: ${Object.keys(errors).map((key) => errorSectionLabels[key]).filter(Boolean).join(", ")}`,
    });

    const handleLaunch = () => {
        const errors = computeErrors();
        setValidationErrors(errors);
        if (Object.keys(errors).length) {
            showValidationToast(errors);
            return;
        }
        void completeSave();
    };

    const completeSave = async () => {
        const errors = computeErrors();
        if (Object.keys(errors).length) {
            setValidationErrors(errors);
            showValidationToast(errors);
            return;
        }
        setSaving(true);
        try {
            const feature: keyof FeatureAccess | undefined = askEmailFirst || template?.category === "Collect leads"
                ? "leadGen"
                : askFollowFirst || template?.category === "Grow followers"
                    ? "askForFollow"
                    : triggerType === "DM keyword" || followUpEnabled || reTriggerEnabled || responses.some((response) => response.type !== "lead")
                        ? "autoReply"
                        : undefined;
            await onSave({ keyword: anyKeyword ? "any" : primaryKeyword, replyMessage: safeFinalDm, triggerType, feature });
        } finally {
            setSaving(false);
        }
    };


    // ── Guided wizard: 1 Trigger & content · 2 Keywords · 3 Message · 4 Review ──
    const maxStep = 4;
    const [step, setStep] = useState(1);
    const [touchedSteps, setTouchedSteps] = useState<Set<number>>(new Set());
    const markTouched = (s: number) => setTouchedSteps((prev) => (prev.has(s) ? prev : new Set(prev).add(s)));
    const stepErrorList = (s: number): string[] => {
        if (s === 1) return [currentErrors.trigger, currentErrors.name, currentErrors.content].filter(Boolean) as string[];
        if (s === 2) return [currentErrors.keywords].filter(Boolean) as string[];
        if (s === 3) return [currentErrors.message, currentErrors.link].filter(Boolean) as string[];
        return [];
    };
    const stepIsValid = (s: number) => stepErrorList(s).length === 0;
    const goToStep = (s: number) => { setStep(Math.min(maxStep, Math.max(1, s))); window.scrollTo({ top: 0, behavior: "smooth" }); };
    const handleContinue = () => {
        markTouched(step);
        if (!stepIsValid(step)) {
            const errors = computeErrors();
            setValidationErrors(errors);
            showValidationToast(errors);
            return;
        }
        if (step < maxStep) goToStep(step + 1);
        else handleLaunch();
    };
    // Item 11: pulse Next once a (possibly template-prefilled) step is valid AND touched.
    // The review step has nothing to fill, so it's ready as soon as it's reached.
    const nextShouldPulse = stepIsValid(step) && (step === maxStep || touchedSteps.has(step));
    const stepHint = (s: number): string => {
        if (s === 1) return !hasTrigger ? "Choose what starts your automation" : currentErrors.name ? "Name your automation up top" : currentErrors.content ? "Select the content to watch" : "Trigger set — you're good to continue";
        if (s === 2) return !keywordRequired ? "No keywords needed — continue" : currentErrors.keywords ? "Add at least one keyword" : "Keywords set — continue";
        if (s === 3) return currentErrors.message ? "Write your main DM message" : currentErrors.link ? "Finish your link details" : "Message ready — continue";
        return "Review the summary and launch";
    };

    return (
        <div className="space-y-4">
            <section className="sticky top-3 z-20 rounded-card border border-white bg-white/95 p-3 shadow-raised backdrop-blur">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                        <button onClick={onCancel} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50">
                            <ArrowRight className="h-4 w-4 rotate-180" />
                        </button>
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Automation builder</p>
                            <input
                                aria-label="Automation name"
                                className="w-full max-w-[260px] truncate border-none bg-transparent text-lg font-semibold text-slate-900 outline-none"
                                value={automationName}
                                onChange={(event) => { setAutomationName(event.target.value); setValidationErrors((prev) => { const next = { ...prev }; delete next.name; return next; }); }}
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {isPro ? (
                            <button
                                onClick={toggleReTrigger}
                                className={cx(
                                    "inline-flex items-center gap-2 rounded-card border px-4 py-2.5 text-sm font-semibold transition",
                                    reTriggerEnabled ? "border-brand/25 bg-brand-soft text-brand" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                )}
                            >
                                <RefreshCw className="h-4 w-4" /> Re-trigger{reTriggerEnabled ? " on" : ""}
                            </button>
                        ) : (
                            <button onClick={toggleReTrigger} className={cx("inline-flex items-center gap-2 rounded-card px-4 py-2.5 text-sm font-semibold", goldCtaCls)}>
                                <Crown className={cx("h-4 w-4", goldCrownCls)} /> Re-trigger <span className="rounded-full bg-white/40 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em]">Pro</span>
                            </button>
                        )}
                    </div>
                </div>
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,380px)] xl:gap-10">
                <div className="space-y-4" onClickCapture={() => markTouched(step)} onFocusCapture={() => markTouched(step)}>
                    <StepHint text={stepHint(step)} valid={stepIsValid(step)} />

                    <Stepper
                        step={step}
                        onStepChange={goToStep}
                        stepLabels={BUILDER_STEPS}
                        backButtonText={<><ArrowRight className="h-4 w-4 rotate-180" /> Back</>}
                        nextButtonText={<>Continue <ArrowRight className="h-4 w-4" /></>}
                        completeButtonText={saving ? "Saving..." : <><Check className="h-4 w-4" /> Launch Automation</>}
                        // Overrides Stepper's own advance: handleContinue validates, then moves or launches.
                        nextButtonProps={{ onClick: handleContinue, disabled: saving, "data-ready": nextShouldPulse ? "" : undefined }}
                    >
                    <Step><div className="space-y-4">
                    {/* Trigger selection */}
                    <BuilderCard title="What starts this automation?" subtitle="Pick the Instagram action that kicks off your flow.">
                        {changingTrigger ? (
                            <div className="space-y-2.5">
                                {triggerOptions.map((option) => (
                                    <TriggerOptionButton key={option.type} option={option} selected={option.type === triggerType} onClick={() => chooseTrigger(option.type)} />
                                ))}
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-3 rounded-card border border-brand/25 bg-brand-soft p-3.5">
                                    <span className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-white text-brand">{activeTrigger.icon}</span>
                                        <span className="min-w-0">
                                            <span className="block text-sm font-semibold text-slate-900">{activeTrigger.title}</span>
                                            <span className="block truncate text-xs font-semibold text-slate-500">{activeTrigger.copy}</span>
                                        </span>
                                    </span>
                                    <button onClick={() => setChangingTrigger(true)} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-brand ring-1 ring-brand/15 transition hover:bg-brand-soft">Change</button>
                                </div>

                                {contentSource === "post" && (
                                    <div className="mt-4 rounded-card border border-slate-100 bg-slate-50/70 p-4">
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                            <div>
                                                <h3 className="text-sm font-semibold text-slate-900">Which posts or reels?</h3>
                                                <p className="text-xs font-semibold text-slate-500">Pick specific content, or listen across all posts & reels.</p>
                                            </div>
                                            {connected && !mediaLoading && hasPosts && (
                                                <button onClick={() => setContentModalOpen(true)} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-hover">
                                                    <ImageIcon className="h-3.5 w-3.5" /> Select posts
                                                </button>
                                            )}
                                        </div>
                                        {connected && !mediaLoading && hasPosts ? (
                                            <SelectedContentChips
                                                titles={selectedPosts}
                                                pool={postPool}
                                                visibleCount={contentVisibleCount}
                                                onShowMore={() => setContentVisibleCount((current) => current + 6)}
                                                onShowLess={() => setContentVisibleCount(3)}
                                                onRemove={removeSelectedContent}
                                            />
                                        ) : (
                                            <MediaSelectorState connected={connected} loading={mediaLoading} isEmpty={!hasPosts} kind="post" onConnect={onConnectAccount} />
                                        )}
                                        <FieldPopup message={validationErrors.content} />
                                    </div>
                                )}

                                {contentSource === "story" && (
                                    <div className="mt-4 space-y-3">
                                        <div className="rounded-card border border-slate-100 bg-slate-50/70 p-4">
                                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                                <div>
                                                    <h3 className="text-sm font-semibold text-slate-900">Which stories?</h3>
                                                    <p className="text-xs font-semibold text-slate-500">Pick the active stories this automation should watch.</p>
                                                </div>
                                                {connected && !mediaLoading && hasStories && (
                                                    <button onClick={() => setContentModalOpen(true)} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-hover">
                                                        <ImageIcon className="h-3.5 w-3.5" /> Select stories
                                                    </button>
                                                )}
                                            </div>
                                            {connected && !mediaLoading && hasStories ? (
                                                <SelectedContentChips
                                                    titles={selectedStories}
                                                    pool={storyPool}
                                                    visibleCount={contentVisibleCount}
                                                    onShowMore={() => setContentVisibleCount((current) => current + 6)}
                                                    onShowLess={() => setContentVisibleCount(3)}
                                                    onRemove={removeSelectedContent}
                                                />
                                            ) : (
                                                <MediaSelectorState connected={connected} loading={mediaLoading} isEmpty={!hasStories} kind="story" onConnect={onConnectAccount} />
                                            )}
                                            <FieldPopup message={validationErrors.content} />
                                        </div>
                                        <div className="rounded-card border border-slate-100 bg-white p-4">
                                            <h3 className="text-sm font-semibold text-slate-900">How should it match?</h3>
                                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                                {["Any story reply", "Specific keyword in story reply", "Emoji/reaction reply", "Story mention"].map((item) => (
                                                    <TriggerSetupOption key={item} label={item} selected={storyReplyMode === item} onClick={() => setStoryReplyMode(item)} />
                                                ))}
                                            </div>
                                            <div className="mt-4 flex items-start justify-between gap-3 rounded-control bg-slate-50 px-3 py-3">
                                                <span className="min-w-0">
                                                    <span className="block text-sm font-semibold text-slate-900">Remove automation when the story expires</span>
                                                    <span className="block text-xs font-semibold text-slate-500">Recommended. Stories disappear after 24 hours.</span>
                                                </span>
                                                <ToggleSwitch active={storyExpirationEnabled} onClick={() => setStoryExpirationEnabled(!storyExpirationEnabled)} />
                                            </div>
                                            {!storyExpirationEnabled && (
                                                <div className="mt-3 flex gap-2 rounded-control border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold leading-5 text-amber-800">
                                                    <AlertTriangle className="h-4 w-4 shrink-0" />
                                                    <span>Heads up: this story disappears after 24 hours. The automation will stay active, but the original story people replied to will no longer be visible.</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {contentSource === "live" && (
                                    <div className="mt-4 rounded-card border border-slate-100 bg-slate-50/70 p-4">
                                        <h3 className="text-sm font-semibold text-slate-900">Live comment trigger</h3>
                                        <p className="text-xs font-semibold text-slate-500">No post to pick &mdash; this listens to comments during your next Instagram Live.</p>
                                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                            {["Any live comment", "Specific live comment keyword"].map((item) => (
                                                <TriggerSetupOption key={item} label={item} selected={liveCommentMode === item} onClick={() => setLiveCommentMode(item)} />
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {contentSource === "dm" && (
                                    <div className="mt-4 rounded-card border border-brand/25 bg-brand-soft/40 p-4">
                                        <div className="flex items-center gap-2">
                                            <Crown className={cx("h-4 w-4", goldCrownCls)} />
                                            <h3 className="text-sm font-semibold text-slate-900">DM keyword trigger</h3>
                                            <SmallBadge label="Pro" tone="gold" />
                                        </div>
                                        <p className="mt-1 text-xs font-semibold text-brand">Start a flow when someone sends a keyword in your DMs. Set your keywords below.</p>
                                    </div>
                                )}
                            </>
                        )}
                    </BuilderCard>

                    {!hasTrigger && (
                        <div className="rounded-card border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
                            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-card bg-white text-brand shadow-rest"><MousePointerClick className="h-6 w-6" /></span>
                            <h3 className="mt-4 text-base font-semibold text-slate-900">Pick a trigger to get started</h3>
                            <p className="mx-auto mt-1.5 max-w-sm text-sm font-semibold leading-6 text-slate-500">Choose what starts your automation above. The rest of the setup appears once you select a trigger.</p>
                        </div>
                    )}
                    </div></Step>

                    <Step><div className="space-y-4">
                    {/* Keyword config */}
                    {keywordRequired && (
                        <BuilderCard title="Which keywords should trigger it?" subtitle="Add the words people will send. Tap a suggestion or type your own.">
                            <InlineKeywordSetup keywords={keywords} anyKeyword={anyKeyword} onAdd={addKeyword} onRemove={removeKeyword} onAnyKeyword={setAnyKeyword} />
                            <FieldPopup message={validationErrors.keywords} />
                        </BuilderCard>
                    )}
                    {!keywordRequired && (
                        <div className="rounded-card border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
                            <h3 className="text-base font-semibold text-slate-900">No keywords needed</h3>
                            <p className="mx-auto mt-1.5 max-w-sm text-sm font-semibold leading-6 text-slate-500">This trigger responds to every matching interaction. Continue to write your message.</p>
                        </div>
                    )}

                    {/* Public replies (keyword-style chips) */}
                    {showsCommentReplies && (
                        <BuilderCard title="Public comment replies" subtitle="Optional. DM-GENIE can also post a public reply under the comment. Add a few so replies feel natural.">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-control border border-slate-200/80 bg-slate-50/80 px-3 py-2">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <Sparkles className="h-3.5 w-3.5 text-brand" />
                                    {isPro
                                        ? "Pro AI Anti-Spam Active — Gemini automatically varies your replies so comments stay unique."
                                        : "Unlock Pro to let Gemini AI vary your public comment replies automatically (prevents spam flags)."}
                                </div>
                                {!isPro && (
                                    <button
                                        type="button"
                                        onClick={onUpgrade}
                                        className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold", goldCtaCls)}
                                    >
                                        <Crown className={cx("h-3 w-3", goldCrownCls)} />
                                        Unlock Pro
                                    </button>
                                )}
                            </div>
                            <InlineReplySetup
                                replies={commentReplies}
                                onAdd={(value) => setCommentReplies((prev) => prev.some((item) => item.toLowerCase() === value.toLowerCase()) ? prev : [...prev, value])}
                                onRemove={(value) => setCommentReplies((prev) => prev.filter((item) => item !== value))}
                                suggestions={defaultCommentReplies}
                            />
                        </BuilderCard>
                    )}

                    </div></Step>

                    <Step><div className="space-y-4">
                    {/* Welcome DM */}
                    <BuilderCard title="Welcome DM" subtitle="The first message people receive. Leave it on for a friendly opener.">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <p className="text-xs font-semibold text-slate-500">Turn off to skip straight to the main message.</p>
                            <ToggleSwitch active={welcomeEnabled} onClick={() => setWelcomeEnabled(!welcomeEnabled)} />
                        </div>
                        <textarea className={`${inputCls} min-h-[64px] resize-none`} placeholder="Hey @username, thanks for commenting." value={welcomeDm} onChange={(event) => setWelcomeDm(event.target.value)} disabled={!welcomeEnabled} />
                    </BuilderCard>

                    {/* Main DM + merged link */}
                    <BuilderCard title="Main DM message" subtitle="The message that delivers your link or answer.">
                        <textarea ref={finalDmRef} className={`${inputCls} min-h-[130px] resize-none`} placeholder="Hey @username, here is the link you asked for." value={finalDm} onChange={(event) => { setFinalDm(event.target.value); setValidationErrors((prev) => { const next = { ...prev }; delete next.message; return next; }); }} />
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button onClick={() => insertFinalToken("@username")} className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-brand-soft hover:text-brand">@username</button>
                            <button onClick={() => insertFinalToken("first name")} className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-brand-soft hover:text-brand">first name</button>
                        </div>
                        <FieldPopup message={validationErrors.message} />

                        <div className="mt-4 rounded-card border border-slate-100 bg-slate-50/70 p-3.5">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900">Add Link <span className="text-slate-500">(Optional)</span></h3>
                                    <p className="text-xs font-semibold text-slate-500">Shows as a tappable button inside the DM. Turn off if you don't need one.</p>
                                </div>
                                <ToggleSwitch active={linkEnabled} onClick={() => { setLinkEnabled(!linkEnabled); setValidationErrors((prev) => { const next = { ...prev }; delete next.link; return next; }); }} />
                            </div>
                            {linkEnabled && (
                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    <Field label="Button text" value={buttonText} onChange={(value) => { setButtonText(value); setValidationErrors((prev) => { const next = { ...prev }; delete next.link; return next; }); }} />
                                    <Field label="Link URL" value={linkUrl} onChange={(value) => { setLinkUrl(value); setValidationErrors((prev) => { const next = { ...prev }; delete next.link; return next; }); }} />
                                </div>
                            )}
                            {linkEnabled && <FieldPopup message={validationErrors.link} />}
                        </div>
                    </BuilderCard>

                    {/* Failed Message Protocol */}
                    <BuilderCard title="If a DM can't be delivered" subtitle="Sometimes Instagram blocks a DM (closed inbox, restrictions, etc.). Choose what DM-GENIE should try instead.">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <p className="text-xs font-semibold text-slate-500">Turn on a fallback so you never miss a lead.</p>
                            <ToggleSwitch active={failedProtocolEnabled} onClick={() => setFailedProtocolEnabled(!failedProtocolEnabled)} />
                        </div>
                        {failedProtocolEnabled && (
                            <FallbackMessageEditor messages={failedMessages} onChange={setFailedMessages} />
                        )}
                    </BuilderCard>

                    {/* Pro features */}
                    <BuilderCard title="Extra steps & Pro features" subtitle="Optional steps that make your automation smarter.">
                        <div className="space-y-2.5">
                            <ProToggleCard
                                icon={<TrendingUp className="h-4 w-4" />}
                                title="Ask them to follow first"
                                copy="Deliver the link only after they follow you."
                                active={askFollowFirst}
                                locked={!accountPlan.featureAccess.askForFollow}
                                onToggle={toggleAskFollowFirst}
                            />
                            <ProToggleCard
                                icon={<UserPlus className="h-4 w-4" />}
                                title="Ask for email first"
                                copy="Capture a lead before sending the final link."
                                active={askEmailFirst}
                                locked={!accountPlan.featureAccess.leadGen}
                                onToggle={toggleAskEmailFirst}
                            />
                            <ProToggleCard
                                icon={<MessageSquare className="h-4 w-4" />}
                                title="Follow-up message"
                                copy="Send one more message after a delay."
                                active={followUpEnabled}
                                locked={!accountPlan.featureAccess.autoReply}
                                onToggle={toggleFollowUp}
                            />
                            {followUpEnabled && accountPlan.featureAccess.autoReply && (
                                <div className="space-y-2 rounded-control bg-slate-50 p-3">
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-white px-2.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                                            <Clock className="h-3 w-3" /> Sent after {FOLLOW_UP_WINDOW_LABEL}
                                        </span>
                                    </div>
                                    <input className={inputCls} value={followUpMessage} onChange={(event) => setFollowUpMessage(event.target.value)} placeholder="Follow-up message" />
                                    <p className="text-[10px] font-semibold leading-4 text-slate-400">{FOLLOW_UP_POLICY_NOTE}</p>
                                </div>
                            )}
                            <ProActionButton
                                icon={<Plus className="h-4 w-4" />}
                                title="Add a response"
                                copy="Cards, images, lead forms, and more."
                                locked={!isPro}
                                onClick={() => setResponseModalOpen(true)}
                            />
                            {responses.length > 0 && (
                                <div className="space-y-1.5">
                                    {responses.map((response, index) => (
                                        <div key={`${response.title}-${index}`} className="flex items-center justify-between gap-3 rounded-control bg-slate-50 px-3 py-2.5">
                                            <span className="min-w-0">
                                                <span className="block text-xs font-semibold text-slate-900">{response.title}</span>
                                                <span className="block truncate text-[11px] font-semibold text-slate-500">{response.summary}</span>
                                            </span>
                                            <button onClick={() => setResponses((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-slate-400 transition hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </BuilderCard>

                    </div></Step>

                    <Step>
                        <div className="space-y-4">
                            <BuilderCard title="Review & launch" subtitle="A quick summary before it goes live.">
                                <div className="space-y-2.5">
                                    <ReviewLine label="Trigger" value={activeTrigger.title} />
                                    <ReviewLine label="Keywords" value={keywordText} />
                                    <ReviewLine label="Welcome DM" value={welcomeEnabled ? safeWelcomeDm : "Skipped"} />
                                    <ReviewLine label="Main message" value={safeFinalDm} />
                                    {linkEnabled && <ReviewLine label="Link button" value={`${buttonText || "Open Link"} → ${linkUrl || "—"}`} />}
                                </div>
                            </BuilderCard>
                        </div>
                    </Step>
                    </Stepper>
                </div>

                <InstagramDmPreview
                    contentSource={contentSource}
                    triggerType={triggerType}
                    username="@dmgennie.in"
                    keyword={primaryKeyword}
                    anyKeyword={anyKeyword}
                    contextMedia={previewContextMedia}
                    storyReplyMode={storyReplyMode}
                    liveCommentMode={liveCommentMode}
                    welcomeEnabled={welcomeEnabled}
                    welcomeDm={safeWelcomeDm}
                    askFollowFirst={askFollowFirst}
                    askEmailFirst={askEmailFirst}
                    finalDm={safeFinalDm}
                    linkEnabled={linkEnabled}
                    buttonText={buttonText}
                    linkUrl={linkUrl}
                    followUpEnabled={followUpEnabled}
                    followUpMessage={followUpMessage}
                />
            </div>

            {contentModalOpen && (
                <ContentSelectorModal
                    kind={contentSource === "story" ? "story" : "post"}
                    items={contentSource === "story" ? storyPool : postPool}
                    initialSelected={selectedContentTitles}
                    isOccupied={(media) => contentSource === "story" ? storyIsOccupied(media) : mediaIsOccupied(media)}
                    onClose={() => setContentModalOpen(false)}
                    onConfirm={confirmContentSelection}
                />
            )}
            {responseModalOpen && (
                <AddResponseModal
                    openingMessageEnabled={welcomeEnabled}
                    featureAccess={accountPlan.featureAccess}
                    onUpgrade={onUpgrade}
                    onClose={() => setResponseModalOpen(false)}
                    onAdd={(response) => {
                        const feature: keyof FeatureAccess = response.type === "lead"
                            ? "leadGen"
                            : response.type === "follow"
                                ? "askForFollow"
                                : "autoReply";
                        if (!requireBuilderFeature(feature, "Upgrade to Pro to unlock this response type.")) return;
                        setResponses((current) => [...current, response]);
                        setResponseModalOpen(false);
                        showBuilderToast(response.type === "lead" ? "Lead form added" : "Response added");
                    }}
                />
            )}
            {duplicateWarning && (
                <ModalShell onClose={() => setDuplicateWarning(null)}>
                    <div className="text-center">
                        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                            <AlertTriangle className="h-6 w-6" />
                        </span>
                        <h2 className="mt-5 text-2xl font-semibold text-slate-900">Some content already has an automation</h2>
                        <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-6 text-slate-500">
                            These already have an automation attached. You can still continue, but more than one automation may respond to the same people.
                        </p>
                        <div className="mx-auto mt-3 max-w-md rounded-control border border-amber-100 bg-amber-50/70 px-3 py-2 text-left text-xs font-bold text-amber-800">
                            {duplicateWarning.title}
                        </div>
                        <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
                            <SecondaryButton onClick={() => (duplicateWarning.onCancel ? duplicateWarning.onCancel() : setDuplicateWarning(null))}>Cancel</SecondaryButton>
                            <PrimaryButton onClick={duplicateWarning.onContinue}>Continue anyway</PrimaryButton>
                        </div>
                    </div>
                </ModalShell>
            )}
        </div>
    );
}

function SelectedContentChips({ titles, pool, visibleCount, onShowMore, onShowLess, onRemove }: { titles: string[]; pool: InstagramMedia[]; visibleCount: number; onShowMore: () => void; onShowLess: () => void; onRemove: (title: string) => void }) {
    if (!titles.length) return <p className="mt-3 text-xs font-semibold text-slate-500">No content selected yet.</p>;
    const shown = titles.slice(0, visibleCount);
    const remaining = titles.length - shown.length;
    return (
        <div className="mt-3">
            <div className="flex flex-wrap gap-2">
                {shown.map((title) => {
                    const media = pool.find((item) => item.title === title);
                    return (
                        <span key={title} className="inline-flex items-center gap-2 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 ring-1 ring-slate-200">
                            <span className={cx("h-4 w-4 rounded-[5px] bg-gradient-to-br", media?.color || "from-slate-200 to-slate-300")} />
                            <span className="max-w-[160px] truncate">{title}</span>
                            <button onClick={() => onRemove(title)} className="text-slate-400 transition hover:text-rose-500" aria-label={`Remove ${title}`}><X className="h-3.5 w-3.5" /></button>
                        </span>
                    );
                })}
                {remaining > 0 && (
                    <button onClick={onShowMore} className="inline-flex items-center rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/15">+{remaining} more</button>
                )}
            </div>
            {visibleCount > 3 && titles.length > 3 && (
                <button onClick={onShowLess} className="mt-2 text-xs font-semibold text-brand">Show less</button>
            )}
        </div>
    );
}

function InlineReplySetup({ replies, onAdd, onRemove, suggestions = [] }: { replies: string[]; onAdd: (value: string) => void; onRemove: (value: string) => void; suggestions?: string[] }) {
    const [draft, setDraft] = useState("");
    const submit = () => {
        const value = draft.trim();
        if (!value) return;
        onAdd(value);
        setDraft("");
    };
    const availableSuggestions = suggestions.filter((item) => !replies.includes(item));
    return (
        <div className="space-y-3">
            {replies.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                    {replies.map((reply) => (
                        <button key={reply} type="button" onClick={() => onRemove(reply)} className="transition">
                            <KeywordChip>{reply} ×</KeywordChip>
                        </button>
                    ))}
                </div>
            ) : (
                <p className="text-xs font-semibold text-slate-500">No public replies yet. Tap a suggestion or type your own below.</p>
            )}
            {availableSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {availableSuggestions.map((suggestion) => (
                        <button key={suggestion} type="button" onClick={() => onAdd(suggestion)} className="inline-flex h-8 items-center rounded-full bg-white px-3 text-xs font-semibold text-brand ring-1 ring-brand/15 transition hover:bg-brand-soft">{suggestion}</button>
                    ))}
                </div>
            )}
            <input
                className="w-full rounded-card border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold outline-none transition focus:border-brand/40 focus:ring-4 focus:ring-brand/10"
                placeholder="Type a public reply and press Enter"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } }}
            />
        </div>
    );
}

function FallbackMessageEditor({ messages, onChange }: { messages: string[]; onChange: (next: string[]) => void }) {
    const update = (index: number, value: string) => onChange(messages.map((message, itemIndex) => itemIndex === index ? value : message));
    const remove = (index: number) => onChange(messages.filter((_, itemIndex) => itemIndex !== index));
    const move = (index: number, direction: number) => {
        const target = index + direction;
        if (target < 0 || target >= messages.length) return;
        const next = [...messages];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    };
    return (
        <div className="space-y-2.5">
            {messages.map((message, index) => (
                <div key={index} className="flex items-start gap-2 rounded-card border border-slate-100 bg-white p-2.5">
                    <div className="flex flex-col pt-1">
                        <button onClick={() => move(index, -1)} disabled={index === 0} className="text-slate-300 transition hover:text-slate-500 disabled:opacity-30" aria-label="Move up"><ChevronDown className="h-3.5 w-3.5 rotate-180" /></button>
                        <button onClick={() => move(index, 1)} disabled={index === messages.length - 1} className="text-slate-300 transition hover:text-slate-500 disabled:opacity-30" aria-label="Move down"><ChevronDown className="h-3.5 w-3.5" /></button>
                    </div>
                    <textarea className="min-h-[46px] flex-1 resize-none bg-transparent text-sm font-bold text-slate-900 outline-none" value={message} onChange={(event) => update(index, event.target.value)} placeholder="Fallback message" />
                    <button onClick={() => remove(index)} className="pt-1 text-slate-400 transition hover:text-rose-500" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
                </div>
            ))}
            <button onClick={() => onChange([...messages, ""])} className="flex h-11 w-full items-center justify-center gap-2 rounded-card border border-dashed border-slate-200 text-sm font-semibold text-slate-500 transition hover:border-brand/40 hover:text-brand">
                <Plus className="h-4 w-4" /> Add fallback message
            </button>
        </div>
    );
}

// Renders the not-connected / loading / empty states for the content selectors.
// Returns null when the account is connected and has content (caller shows the picker).
function MediaSelectorState({ connected, loading, isEmpty, kind, onConnect }: { connected: boolean; loading: boolean; isEmpty: boolean; kind: "post" | "story"; onConnect: () => void }) {
    const label = kind === "story" ? "stories" : "posts or reels";
    if (!connected) {
        return (
            <div className="mt-3 flex flex-col items-center gap-3 rounded-card border border-dashed border-brand/25 bg-brand-soft/50 px-4 py-6 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand"><Instagram className="h-5 w-5" /></span>
                <div>
                    <p className="text-sm font-semibold text-slate-900">Connect your Instagram account first</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">You need a connected account before you can pick {label}.</p>
                </div>
                <button onClick={onConnect} className="fx-btn inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-hover">
                    <Instagram className="h-3.5 w-3.5" /> Connect account
                </button>
            </div>
        );
    }
    if (loading) {
        return (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-card border border-slate-100 bg-white px-4 py-6 text-sm font-bold text-slate-500">
                <RefreshCw className="h-4 w-4 animate-spin" /> Loading your {label}…
            </div>
        );
    }
    if (isEmpty) {
        return (
            <div className="mt-3 flex flex-col items-center gap-2 rounded-card border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
                <ImageIcon className="h-7 w-7 text-slate-300" />
                <p className="text-sm font-semibold text-slate-900">No {kind === "story" ? "active stories" : "posts or reels"} yet</p>
                <p className="text-xs font-semibold text-slate-500">{kind === "story" ? "Post a story on this account to use story-reply automations." : "Upload a post or reel on this account to select it here."}</p>
            </div>
        );
    }
    return null;
}

function ContentSelectCard({ media, kind, selected, occupied, onClick }: { media: InstagramMedia; kind: "post" | "story"; selected: boolean; occupied: boolean; onClick: () => void }) {
    const isAll = media.id === "all";
    return (
        <button onClick={onClick} className={cx("group rounded-card border p-2 text-left transition", selected ? "border-brand bg-brand-soft" : "border-slate-100 bg-white hover:border-brand/15")}>
            <div className={cx("relative flex h-28 items-center justify-center overflow-hidden rounded-control bg-gradient-to-br", media.color)}>
                {media.thumbnailUrl && !isAll && (
                    <img src={media.thumbnailUrl} alt={media.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                )}
                <div className="absolute inset-0 bg-black/10" />
                {isAll ? <LayoutGrid className="relative h-7 w-7 text-slate-500" /> : !media.thumbnailUrl && <Instagram className="relative h-7 w-7 text-white/90" />}
                <span className="absolute right-1.5 top-1.5 rounded-full bg-black/30 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-white">{kind === "story" ? "Story" : media.type}</span>
                {selected && <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-brand"><Check className="h-3 w-3 stroke-[3]" /></span>}
            </div>
            <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-900">{media.title}</p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">{isAll ? "All content" : media.metric}{occupied ? " · In use" : ""}</p>
        </button>
    );
}

function ContentSelectorModal({ kind, items, initialSelected, isOccupied, onClose, onConfirm }: { kind: "post" | "story"; items: InstagramMedia[]; initialSelected: string[]; isOccupied: (media: InstagramMedia) => boolean; onClose: () => void; onConfirm: (titles: string[]) => void }) {
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("All");
    const [selected, setSelected] = useState<string[]>(initialSelected);
    const filters = kind === "post" ? ["All", "Posts", "Reels", "Carousels"] : ["All"];
    const visible = items.filter((media) => {
        const matchesQuery = `${media.title} ${media.caption} ${media.metric}`.toLowerCase().includes(query.toLowerCase());
        const matchesType = filter === "All" || media.id === "all" || (filter === "Posts" && media.type === "Post") || (filter === "Reels" && media.type === "Reel") || (filter === "Carousels" && media.type === "Carousel");
        return matchesQuery && matchesType;
    });
    const toggle = (media: InstagramMedia) => {
        if (media.id === "all") {
            setSelected(["All posts & reels"]);
            return;
        }
        setSelected((prev) => {
            const withoutAll = prev.filter((title) => title !== "All posts & reels");
            return withoutAll.includes(media.title) ? withoutAll.filter((title) => title !== media.title) : [...withoutAll, media.title];
        });
    };
    return (
        <ModalShell onClose={onClose} wide>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-semibold text-slate-900">{kind === "story" ? "Select stories" : "Select posts or reels"}</h2>
                    <p className="mt-1 text-sm font-semibold text-slate-500">Choose the content this automation should watch. You can pick more than one.</p>
                </div>
                <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-5 space-y-4">
                <SearchBox value={query} onChange={setQuery} placeholder={kind === "story" ? "Search stories..." : "Search posts or reels..."} />
                {filters.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                        {filters.map((item) => (
                            <button key={item} onClick={() => setFilter(item)} className={cx("rounded-full px-4 py-2 text-xs font-semibold transition", filter === item ? "premium-button text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100")}>{item}</button>
                        ))}
                    </div>
                )}
                <div className="max-h-[52vh] overflow-y-auto pr-1">
                    {visible.length ? (
                        <div className="grid gap-3 sm:grid-cols-3">
                            {visible.map((media) => (
                                <ContentSelectCard key={media.id} media={media} kind={kind} selected={selected.includes(media.title)} occupied={isOccupied(media)} onClick={() => toggle(media)} />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-card border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                            <ImageIcon className="mx-auto h-8 w-8 text-slate-300" />
                            <p className="mt-3 text-sm font-semibold text-slate-900">Nothing found</p>
                            <p className="mt-1 text-xs font-semibold text-slate-500">Try another search or filter.</p>
                        </div>
                    )}
                </div>
                <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-500">{selected.length} selected</span>
                    <div className="flex gap-2">
                        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
                        <PrimaryButton onClick={() => onConfirm(selected)}>Confirm selection</PrimaryButton>
                    </div>
                </div>
            </div>
        </ModalShell>
    );
}

function TriggerOptionButton({ option, selected, onClick }: { option: { type: string; title: string; copy: string; icon: ReactNode; pro: boolean }; selected: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={cx(
                "flex w-full items-center gap-3 rounded-card border p-3.5 text-left transition",
                selected
                    ? "border-brand bg-brand-soft"
                    : option.pro
                        ? "border-brand/25 bg-brand-soft/40 hover:bg-brand-soft"
                        : "border-slate-100 bg-white hover:border-brand/15 hover:bg-brand-soft/30"
            )}
        >
            <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-control", selected ? "bg-white text-brand" : option.pro ? "bg-brand-soft text-brand" : "bg-slate-50 text-slate-500")}>{option.icon}</span>
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">{option.title}{option.pro && <SmallBadge label="Pro" tone="gold" />}</span>
                <span className="block truncate text-xs font-semibold text-slate-500">{option.copy}</span>
            </span>
            {selected ? <CheckCircle2 className="h-5 w-5 shrink-0 text-brand" /> : option.pro ? <Crown className={cx("h-4 w-4 shrink-0", goldCrownCls)} /> : <ChevronDown className="h-4 w-4 -rotate-90 shrink-0 text-slate-300" />}
        </button>
    );
}

function ProToggleCard({ icon, title, copy, active, locked, onToggle }: { icon: ReactNode; title: string; copy: string; active: boolean; locked: boolean; onToggle: () => void }) {
    const id = useId();
    // Locked: the whole card is a button that opens the upgrade. Unlocked: a <label> for the switch.
    const Row = locked ? "button" : "label";
    return (
        <Row
            {...(locked ? { type: "button" as const, onClick: onToggle } : { htmlFor: id })}
            className={cx(
                "cursor-pointer",
                "flex w-full items-center gap-3 rounded-card border p-3 text-left transition",
                locked ? "border-brand/25 bg-brand-soft/40 hover:bg-brand-soft" : active ? "border-brand/25 bg-brand-soft" : "border-slate-100 bg-slate-50 hover:bg-white"
            )}
        >
            <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-control ring-1", locked ? "bg-brand-soft text-brand ring-brand/20" : "bg-white text-brand ring-slate-100")}>{locked ? <Crown className={cx("h-4 w-4", goldCrownCls)} /> : icon}</span>
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">{title}{locked && <SmallBadge label="Pro" tone="gold" />}</span>
                <span className="block text-xs font-semibold text-slate-500">{copy}</span>
            </span>
            {locked ? <Lock className="h-4 w-4 shrink-0 text-brand" /> : <ToggleSwitch id={id} active={active} onClick={onToggle} label={title} />}
        </Row>
    );
}

function ProActionButton({ icon, title, copy, locked, onClick }: { icon: ReactNode; title: string; copy: string; locked: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={cx(
                "flex w-full items-center gap-3 rounded-card border p-3 text-left transition",
                locked ? "border-brand/25 bg-brand-soft/40 hover:bg-brand-soft" : "border-brand/15 bg-brand-soft/40 hover:bg-brand-soft"
            )}
        >
            <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-control ring-1", locked ? "bg-brand-soft text-brand ring-brand/20" : "bg-white text-brand ring-brand/15")}>{locked ? <Crown className={cx("h-4 w-4", goldCrownCls)} /> : icon}</span>
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">{title}{locked && <SmallBadge label="Pro" tone="gold" />}</span>
                <span className="block text-xs font-semibold text-slate-500">{copy}</span>
            </span>
            {locked ? <Lock className="h-4 w-4 shrink-0 text-brand" /> : <Plus className="h-4 w-4 shrink-0 text-brand" />}
        </button>
    );
}

function DmBubble({ children, side }: { children: ReactNode; side: "left" | "right" }) {
    return <div className={cx("max-w-[80%] rounded-card px-3.5 py-2 text-[13px] font-semibold leading-5", side === "right" ? "ml-auto rounded-br-control bg-[#3797F0] text-white" : "mr-auto rounded-bl-control bg-slate-100 text-slate-900")}>{children}</div>;
}

function InstagramDmPreview({
    contentSource,
    triggerType,
    username,
    keyword,
    anyKeyword,
    contextMedia,
    welcomeEnabled,
    welcomeDm,
    askFollowFirst,
    askEmailFirst,
    finalDm,
    linkEnabled,
    buttonText,
    linkUrl,
    followUpEnabled,
    followUpMessage,
}: {
    contentSource: string;
    triggerType: string;
    username: string;
    keyword: string;
    anyKeyword: boolean;
    contextMedia: InstagramMedia;
    storyReplyMode: string;
    liveCommentMode: string;
    welcomeEnabled: boolean;
    welcomeDm: string;
    askFollowFirst: boolean;
    askEmailFirst: boolean;
    finalDm: string;
    linkEnabled: boolean;
    buttonText: string;
    linkUrl: string;
    followUpEnabled: boolean;
    followUpMessage: string;
}) {
    const previewKeyword = anyKeyword ? "any keyword" : keyword || "link";
    const incoming = triggerType === "DM keyword"
        ? (anyKeyword ? "Hi 👋" : previewKeyword)
        : triggerType === "Story reply"
            ? (anyKeyword ? "Replied to your story" : previewKeyword)
            : triggerType === "Live comment"
                ? (anyKeyword ? "Commented on your live" : previewKeyword)
                : (anyKeyword ? "Commented on your post" : previewKeyword);
    const contextLabel = contentSource === "story"
        ? "Story reply"
        : contentSource === "live"
            ? "Live comment"
            : contentSource === "dm"
                ? "Direct message"
                : contextMedia.id === "all"
                    ? "Comment on any post or reel"
                    : `Comment on ${contextMedia.title}`;

    return (
        <aside className="xl:sticky xl:top-24 xl:self-start xl:justify-self-end">
            <div className="mb-3 flex items-center justify-between">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Live preview</p>
                    <p className="text-sm font-semibold text-slate-900">How your DM will look</p>
                </div>
                <SmallBadge label="Auto-synced" tone="green" />
            </div>
            <div className="mx-auto w-full max-w-[330px] overflow-hidden rounded-[42px] border-[11px] border-slate-900 bg-white shadow-overlay">
                <div className="flex items-center justify-between bg-white px-6 pt-3 pb-1 text-[11px] font-semibold text-slate-900">
                    <span>9:41</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-5 rounded-[3px] bg-slate-900/80" /></span>
                </div>
                <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-2.5">
                    <ArrowRight className="h-5 w-5 rotate-180 text-slate-900" />
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">D</span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{username.replace("@", "")}</p>
                        <p className="text-[10px] font-bold text-slate-400">Active now</p>
                    </div>
                    <Radio className="h-5 w-5 text-slate-300" />
                </div>
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-2">
                    <span className={cx("h-7 w-7 shrink-0 rounded-control bg-gradient-to-br", contextMedia.color)} />
                    <p className="truncate text-[11px] font-bold text-slate-500">{contextLabel}</p>
                </div>
                <div className="flex min-h-[470px] flex-col gap-2 bg-white px-3.5 py-4">
                    <DmBubble side="left">{incoming}</DmBubble>
                    {welcomeEnabled && <DmBubble side="right">{welcomeDm}</DmBubble>}
                    {askFollowFirst && <DmBubble side="right">Please follow {username} first, then I&apos;ll send it.</DmBubble>}
                    {askEmailFirst && <DmBubble side="right">Drop your email and I&apos;ll send it right over.</DmBubble>}
                    <DmBubble side="right">{finalDm}</DmBubble>
                    {linkEnabled && (
                        <div className="ml-auto w-[80%] overflow-hidden rounded-card border border-slate-200">
                            <div className={cx("h-20 bg-gradient-to-br", contextMedia.color)} />
                            <div className="bg-white px-3 py-2">
                                <p className="truncate text-[10px] font-bold text-slate-400">{linkUrl || "https://dmgennie.in"}</p>
                                <p className="truncate text-xs font-semibold text-slate-900">{buttonText || "Open Link"}</p>
                            </div>
                            <div className="border-t border-slate-100 bg-white py-2 text-center text-xs font-semibold text-[#3797F0]">{buttonText || "Open Link"}</div>
                        </div>
                    )}
                    {followUpEnabled && <DmBubble side="right">{followUpMessage}</DmBubble>}
                    <div className="mt-auto flex items-center justify-between rounded-full bg-slate-100 px-4 py-2.5">
                        <span className="text-xs font-semibold text-slate-400">Message...</span>
                        <span className="text-xs font-semibold text-[#3797F0]">Send</span>
                    </div>
                </div>
            </div>
        </aside>
    );
}

function AutomationSuccessModal({ onClose }: { onClose: () => void }) {
    return (
        <ModalShell onClose={onClose}>
            <div className="text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-card bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                    <CheckCircle2 className="h-8 w-8" />
                </span>
                <h2 className="mt-5 text-2xl font-semibold text-slate-900">Automation is live</h2>
                <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-6 text-slate-500">DM-GENIE will now respond when your trigger is matched.</p>
                <div className="mt-6 flex justify-center">
                    <PrimaryButton onClick={onClose}>View automation</PrimaryButton>
                </div>
            </div>
        </ModalShell>
    );
}

const BUILDER_STEPS = ["Trigger & content", "Keywords", "Final DM", "Review"];

// Item 8: a box that tells the user what the current step needs next.
function StepHint({ text, valid }: { text: string; valid: boolean }) {
    return (
        <div className={cx("flex items-center gap-2 rounded-control border px-3.5 py-2.5 text-sm font-semibold transition", valid ? "border-emerald-100 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700")}>
            {valid ? <Check className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            <span>{text}</span>
        </div>
    );
}

function ReviewLine({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-start justify-between gap-4 rounded-control bg-slate-50 px-3.5 py-2.5">
            <span className="shrink-0 text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</span>
            <span className="min-w-0 flex-1 break-words text-right text-sm font-bold text-slate-700">{value}</span>
        </div>
    );
}

// Item 12: small popup box pointing out a missing input.
function FieldPopup({ message }: { message?: string }) {
    if (!message) return null;
    return (
        <div className="relative mt-2 inline-flex items-center gap-1.5 rounded-control border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 shadow-rest">
            <span className="absolute -top-1.5 left-4 h-3 w-3 rotate-45 border-l border-t border-rose-200 bg-rose-50" />
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {message}
        </div>
    );
}

function BuilderCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
    return (
        <section className="rounded-card border border-white bg-white p-4 shadow-raised sm:p-5">
            <div className="mb-4">
                <h2 className="text-xl font-semibold tracking-[-0.03em] text-slate-900">{title}</h2>
                <p className="mt-1 text-sm font-semibold text-slate-500">{subtitle}</p>
            </div>
            {children}
        </section>
    );
}

function TriggerSetupOption({ label, selected, disabled, onClick }: { label: string; selected: boolean; disabled?: boolean; onClick: () => void }) {
    return (
        <button
            disabled={disabled}
            onClick={onClick}
            className={cx(
                "flex h-12 items-center justify-between rounded-card border px-3 text-left text-xs font-semibold transition",
                selected ? "border-brand bg-white text-slate-900" : "border-slate-100 bg-white/70 text-slate-500 hover:border-brand/15 hover:bg-white",
                disabled && "cursor-not-allowed opacity-50"
            )}
        >
            <span>{label}</span>
            {disabled ? <SmallBadge label="Coming soon" tone="gray" /> : selected && <CheckCircle2 className="h-4 w-4 text-brand" />}
        </button>
    );
}

function InlineKeywordSetup({
    keywords,
    anyKeyword,
    onAdd,
    onRemove,
    onAnyKeyword,
    suggestions = suggestedKeywords,
    helper = "Automation will trigger on any comment.",
}: {
    keywords: string[];
    anyKeyword: boolean;
    onAdd: (keyword: string) => void;
    onRemove: (keyword: string) => void;
    onAnyKeyword: (active: boolean) => void;
    suggestions?: string[];
    helper?: string;
}) {
    const [draftKeyword, setDraftKeyword] = useState("");
    const submitKeyword = () => {
        if (!draftKeyword.trim()) return;
        onAdd(draftKeyword);
        setDraftKeyword("");
    };

    return (
        <div className="space-y-3">
            {keywords.length > 0 && (
                <div className={cx("flex flex-wrap gap-2", anyKeyword && "opacity-45")}>
                    {keywords.map((keyword) => (
                        <button key={keyword} type="button" onClick={() => onRemove(keyword)} className="transition">
                            <KeywordChip>+{keyword} ×</KeywordChip>
                        </button>
                    ))}
                </div>
            )}
            <div className={cx("flex flex-wrap gap-2", anyKeyword && "pointer-events-none opacity-45")}>
                {suggestions.map((keyword) => (
                    <SuggestedKeywordButton key={keyword} keyword={keyword} selected={keywords.includes(keyword)} onClick={() => onAdd(keyword)} />
                ))}
            </div>
            <input
                className="w-full rounded-card border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold outline-none transition focus:border-brand/40 focus:ring-4 focus:ring-brand/10 disabled:cursor-not-allowed"
                placeholder="Type a keyword and press Enter"
                disabled={anyKeyword}
                value={draftKeyword}
                onChange={(event) => setDraftKeyword(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        submitKeyword();
                    }
                }}
            />
            <ToggleMini label="Any keyword" active={anyKeyword} onClick={() => onAnyKeyword(!anyKeyword)} />
            {anyKeyword && <p className="rounded-control bg-brand-soft px-3 py-2 text-xs font-bold text-brand">{helper}</p>}
        </div>
    );
}

function AddResponseModal({
    openingMessageEnabled,
    featureAccess,
    onUpgrade,
    onClose,
    onAdd,
}: {
    openingMessageEnabled: boolean;
    featureAccess: FeatureAccess;
    onUpgrade: () => void;
    onClose: () => void;
    onAdd: (response: ResponseConfig) => void;
}) {
    const [selectedType, setSelectedType] = useState<string | null>(null);
    const [title, setTitle] = useState("Creator resource");
    const [description, setDescription] = useState("A quick next step for your audience.");
    const [message, setMessage] = useState("Here is the extra detail you asked for.");
    const [imageUrl, setImageUrl] = useState("");
    const [buttonLabel, setButtonLabel] = useState("Open");
    const [buttonUrl, setButtonUrl] = useState("https://dmgennie.in/guide");
    const [leadFields, setLeadFields] = useState(["Name", "Email"]);
    const [customQuestion, setCustomQuestion] = useState("What are you building?");
    const options = [
        { id: "follow", title: "Ask For Follow", copy: "Ask users to follow before sending the link.", icon: <TrendingUp className="h-4 w-4" />, feature: "askForFollow" as const },
        { id: "card", title: "Card Message", copy: "Send a rich card with title, image, and button.", icon: <ClipboardList className="h-4 w-4" />, feature: "autoReply" as const },
        { id: "text", title: "Text Message", copy: "Send a simple text reply.", icon: <MessageSquare className="h-4 w-4" />, feature: "autoReply" as const },
        { id: "image", title: "Image Message", copy: "Send a visual response in the DM.", icon: <ImageIcon className="h-4 w-4" />, feature: "autoReply" as const },
        { id: "lead", title: "Lead Forms", copy: "Collect email or phone before final delivery.", icon: <UserPlus className="h-4 w-4" />, feature: "leadGen" as const },
    ];
    const selectedOption = options.find((option) => option.id === selectedType);
    const toggleLeadField = (field: string) => {
        setLeadFields((current) => current.includes(field) ? current.filter((item) => item !== field) : [...current, field]);
    };
    const saveResponse = () => {
        if (!selectedOption) return;
        const summary = selectedOption.id === "lead"
            ? `Collect ${leadFields.join(", ") || "lead details"}${customQuestion.trim() ? ` · ${customQuestion.trim()}` : ""}`
            : selectedOption.id === "card"
                ? `${title} · ${buttonLabel || "Open"}`
                : selectedOption.id === "image"
                    ? `${imageUrl ? "Image URL added" : "Image placeholder"}${message.trim() ? ` · ${message.trim()}` : ""}`
                    : selectedOption.id === "follow"
                        ? "Ask user to follow before delivery"
                        : message || "Text response";
        onAdd({ type: selectedOption.id, title: selectedOption.title, summary, fields: selectedOption.id === "lead" ? leadFields : undefined });
    };

    return (
        <ModalShell onClose={onClose}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-semibold text-slate-900">Add Response</h2>
                    <p className="mt-1 text-sm font-semibold text-slate-500">{selectedOption ? selectedOption.copy : "Choose a response type and configure it for this demo flow."}</p>
                </div>
                {selectedOption && <button onClick={() => setSelectedType(null)} className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100">Back</button>}
            </div>
            {!openingMessageEnabled && (
                <div className="mt-4 rounded-card border border-amber-100 bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-800">
                    Opening message is turned off. Some response types require it.
                </div>
            )}
            {openingMessageEnabled && (
                <div className="mt-4 rounded-card border border-brand/15 bg-brand-soft p-3 text-xs font-bold leading-5 text-brand">
                    Add one response at a time to keep your flow easy to understand.
                </div>
            )}
            {!selectedOption ? (
                <div className="mt-4 space-y-2">
                    {options.map((option) => {
                        const locked = !featureAccess[option.feature];
                        return (
                        <button key={option.title} onClick={() => locked ? onUpgrade() : setSelectedType(option.id)} className={cx("flex w-full items-center gap-3 rounded-card border bg-white p-3 text-left transition hover:border-brand/15 hover:bg-brand-soft/30", locked ? "border-brand/20 bg-brand-soft/40" : "border-slate-100")}>
                            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-slate-50 text-brand">{option.icon}</span>
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">{option.title}<SmallBadge label={locked ? "Pro" : "Included"} tone={locked ? "gold" : "green"} /></span>
                                <span className="block text-xs font-semibold text-slate-500">{option.copy}</span>
                                {locked && <span className="mt-1 block text-[11px] font-bold text-brand">Upgrade to Pro to unlock this response.</span>}
                            </span>
                            {locked ? <Lock className="h-4 w-4 text-brand" /> : <ChevronDown className="h-4 w-4 -rotate-90 text-slate-300" />}
                        </button>
                        );
                    })}
                </div>
            ) : (
                <div className="mt-4 space-y-3 rounded-card border border-slate-100 bg-slate-50 p-4">
                    {selectedOption.id === "follow" && (
                        <div>
                            <Label>Follow request message</Label>
                            <textarea className={`${inputCls} min-h-[110px] resize-none`} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Please follow @dmgennie.in first and I will send the link." />
                        </div>
                    )}
                    {selectedOption.id === "card" && (
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Field label="Card title" value={title} onChange={setTitle} />
                            <Field label="Button text" value={buttonLabel} onChange={setButtonLabel} />
                            <div className="sm:col-span-2">
                                <Field label="Description" value={description} onChange={setDescription} />
                            </div>
                            <Field label="Image URL" value={imageUrl} onChange={setImageUrl} />
                            <Field label="Button URL" value={buttonUrl} onChange={setButtonUrl} />
                        </div>
                    )}
                    {selectedOption.id === "text" && (
                        <div className="space-y-3">
                            <div>
                                <Label>Message text</Label>
                                <textarea className={`${inputCls} min-h-[110px] resize-none`} value={message} onChange={(event) => setMessage(event.target.value)} />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Field label="Optional button text" value={buttonLabel} onChange={setButtonLabel} />
                                <Field label="Optional button URL" value={buttonUrl} onChange={setButtonUrl} />
                            </div>
                        </div>
                    )}
                    {selectedOption.id === "image" && (
                        <div className="space-y-3">
                            <Field label="Image URL or upload placeholder" value={imageUrl} onChange={setImageUrl} />
                            <Field label="Optional caption" value={message} onChange={setMessage} />
                        </div>
                    )}
                    {selectedOption.id === "lead" && (
                        <div className="space-y-3">
                            <div>
                                <Label>Lead fields</Label>
                                <div className="flex flex-wrap gap-2">
                                    {["Name", "Email", "Phone", "Custom question"].map((field) => (
                                        <button key={field} onClick={() => toggleLeadField(field)} className={cx("rounded-full px-3 py-2 text-xs font-semibold ring-1 transition", leadFields.includes(field) ? "bg-brand text-white ring-brand" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50")}>{field}</button>
                                    ))}
                                </div>
                            </div>
                            {leadFields.includes("Custom question") && <Field label="Custom question" value={customQuestion} onChange={setCustomQuestion} />}
                        </div>
                    )}
                    <p className="text-xs font-bold text-slate-500">This setting is saved locally until backend support is connected.</p>
                </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
                <SecondaryButton onClick={onClose}>Close</SecondaryButton>
                {selectedOption && <PrimaryButton onClick={saveResponse}><Check className="h-4 w-4" /> Add response</PrimaryButton>}
            </div>
        </ModalShell>
    );
}

function KeywordChip({ children }: { children: ReactNode }) {
    return <span className="inline-flex h-8 items-center rounded-full bg-brand-soft px-3 text-xs font-semibold text-brand ring-1 ring-brand/15">{children}</span>;
}

function SuggestedKeywordButton({ keyword, selected, onClick }: { keyword: string; selected: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={cx(
                "inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold ring-1 transition",
                selected ? "bg-brand text-white ring-brand" : "bg-white text-brand ring-brand/15 hover:bg-brand-soft"
            )}
        >
            +{keyword}
        </button>
    );
}

// Rows are <label>s pointing at the switch, so clicking the text still toggles
// without nesting a button inside a button.
function ToggleMini({ label, active, onClick }: { label: string; active: boolean; onClick?: () => void }) {
    const id = useId();
    return (
        <label htmlFor={id} className="mt-3 flex w-full cursor-pointer items-center justify-between rounded-control bg-slate-50 px-3 py-2 text-left transition hover:bg-slate-100">
            <span className="text-xs font-semibold text-slate-600">{label}</span>
            <ToggleSwitch id={id} active={active} onClick={() => onClick?.()} label={label} />
        </label>
    );
}

function ToggleSwitch({ active, onClick, label = "Toggle setting", disabled, id }: { active: boolean; onClick: () => void; label?: string; disabled?: boolean; id?: string }) {
    return <SquishSwitch id={id} checked={active} onChange={() => onClick()} ariaLabel={label} disabled={disabled} className={disabled ? "cursor-wait opacity-60" : undefined} />;
}

function SmallBadge({ label, tone }: { label: string; tone: "purple" | "gold" | "green" | "gray" }) {
    const tones = {
        purple: "bg-brand-soft text-brand ring-brand/15",
        gold: "bg-brand-soft text-brand ring-brand/20",
        green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
        gray: "bg-slate-100 text-slate-500 ring-slate-200",
    };
    return <span className={cx("inline-flex h-5 items-center rounded-full px-2 text-[9px] font-semibold uppercase tracking-[0.08em] ring-1", tones[tone])}>{label}</span>;
}

function ModalShell({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm">
            <button aria-label="Close modal" className="fixed inset-0 cursor-default" onClick={onClose} />
            <div className={cx("relative mx-auto my-8 rounded-panel border border-white bg-white p-5 shadow-overlay", wide ? "max-w-5xl" : "max-w-3xl")}>
                {children}
            </div>
        </div>
    );
}

function ContactsPage({
    contacts,
    metrics,
    loading,
    search,
    onSearch,
    onNavigate,
    onRefresh,
    accountPlan,
    onUpgrade,
}: {
    contacts: ContactRecord[];
    metrics: ContactMetrics;
    loading: boolean;
    search: string;
    onSearch: (value: string) => void;
    onNavigate: (tab: Tab) => void;
    onRefresh: () => Promise<boolean>;
    accountPlan: AccountPlanState;
    onUpgrade: () => void;
}) {
    const [sourceFilter, setSourceFilter] = useState("All sources");
    const [relationshipFilter, setRelationshipFilter] = useState("All relationships");
    const [dateFilter, setDateFilter] = useState("All dates");
    const [emailFilter, setEmailFilter] = useState("All emails");
    const [segment, setSegment] = useState("All contacts");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [selectedContact, setSelectedContact] = useState<ContactRecord | null>(null);
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    const showToast = notify;

    const stats = useMemo(() => [
        { label: "Total Contacts", value: safeNumber(metrics.totalContacts).toLocaleString(), helper: "Captured leads", icon: <Users className="h-4 w-4" />, tone: "purple" },
        { label: "With Email", value: safeNumber(metrics.withEmail).toLocaleString(), helper: "Ready to export", icon: <Mail className="h-4 w-4" />, tone: "green" },
        { label: "Active Today", value: safeNumber(metrics.activeToday).toLocaleString(), helper: "Recent interactions", icon: <Activity className="h-4 w-4" />, tone: "blue" },
        { label: "New This Week", value: safeNumber(metrics.newThisWeek).toLocaleString(), helper: "Fresh contacts", icon: <UserPlus className="h-4 w-4" />, tone: "indigo" },
        { label: "From Automations", value: safeNumber(metrics.fromAutomations).toLocaleString(), helper: "Workflow sourced", icon: <Bot className="h-4 w-4" />, tone: "amber" },
    ], [metrics]);

    const filteredContacts = useMemo(() => {
        const query = search.trim().toLowerCase();
        return contacts.filter((contact) => {
            const searchText = `${safeText(contact.name)} ${safeText(contact.username)} ${safeText(contact.email)}`.toLowerCase();
            const matchesQuery = !query || searchText.includes(query);
            const matchesSource = sourceFilter === "All sources"
                || contact.sourceType === sourceFilter
                || (sourceFilter === "Automation name" && contact.source !== "Unknown source");
            const matchesRelationship = relationshipFilter === "All relationships" || contact.relationship === relationshipFilter;
            const matchesEmail = emailFilter === "All emails"
                || (emailFilter === "Has email" && hasCapturedEmail(contact))
                || (emailFilter === "No email" && !hasCapturedEmail(contact));
            const lastInteractionDate = contact.lastInteractionAt || contact.joinedDate;
            const matchesDate = dateFilter === "All dates" || isContactWithin(lastInteractionDate, dateFilter);
            const matchesSegment = segment === "All contacts"
                || (segment === "New contacts" && isContactWithin(contact.joinedDate, "This week"))
                || (segment === "With email" && hasCapturedEmail(contact))
                || (segment === "From automations" && contact.sourceType !== "Direct DM")
                || (segment === "Active today" && isContactWithin(lastInteractionDate, "Today"))
                || (segment === "No email" && !hasCapturedEmail(contact));
            return matchesQuery && matchesSource && matchesRelationship && matchesEmail && matchesDate && matchesSegment;
        });
    }, [contacts, dateFilter, emailFilter, relationshipFilter, search, segment, sourceFilter]);

    useEffect(() => {
        setPage(1);
    }, [search, sourceFilter, relationshipFilter, dateFilter, emailFilter, segment, rowsPerPage]);

    useEffect(() => {
        setSelectedIds((current) => {
            const available = new Set(filteredContacts.map((contact) => contact.id));
            const next = new Set(Array.from(current).filter((id) => available.has(id)));
            return next.size === current.size ? current : next;
        });
    }, [filteredContacts]);

    const totalPages = Math.max(1, Math.ceil(filteredContacts.length / rowsPerPage));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * rowsPerPage;
    const pageContacts = filteredContacts.slice(startIndex, startIndex + rowsPerPage);
    const rangeStart = filteredContacts.length ? startIndex + 1 : 0;
    const rangeEnd = Math.min(startIndex + rowsPerPage, filteredContacts.length);
    const pageSelected = pageContacts.length > 0 && pageContacts.every((contact) => selectedIds.has(contact.id));

    const resetFilters = () => {
        onSearch("");
        setSourceFilter("All sources");
        setRelationshipFilter("All relationships");
        setDateFilter("All dates");
        setEmailFilter("All emails");
        setSegment("All contacts");
        setSelectedIds(new Set<string>());
        showToast("Filters cleared");
    };

    const toggleContactSelection = (id: string) => {
        setSelectedIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleVisibleSelection = () => {
        setSelectedIds((current) => {
            const next = new Set(current);
            if (pageSelected) pageContacts.forEach((contact) => next.delete(contact.id));
            else pageContacts.forEach((contact) => next.add(contact.id));
            return next;
        });
    };

    const exportContacts = (scope: "filtered" | "selected" | "all" = "filtered") => {
        if (!accountPlan.featureAccess.exportCsv) {
            showToast("Upgrade to Pro to unlock this feature.");
            onUpgrade();
            return;
        }
        const rows = scope === "selected"
            ? contacts.filter((contact) => selectedIds.has(contact.id))
            : scope === "all"
                ? contacts
                : filteredContacts;
        if (!rows.length) {
            showToast("No contacts available to export");
            return;
        }
        const csv = buildContactsCsv(rows);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `dmgennie-contacts-${scope}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast("Contacts exported successfully");
    };

    const exportContact = (contact: ContactRecord) => {
        if (!accountPlan.featureAccess.exportCsv) {
            showToast("Upgrade to Pro to unlock this feature.");
            onUpgrade();
            return;
        }
        const csv = buildContactsCsv([contact]);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `dmgennie-contact-${contact.username.replace("@", "") || contact.id}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast("Contact exported successfully");
    };

    const copyText = async (value: string, label: string) => {
        if (!value || value === "No email captured" || value === "Unknown Instagram user") {
            showToast(`${label} is not available`);
            return;
        }
        try {
            await navigator.clipboard.writeText(value);
            showToast(`${label} copied`);
        } catch {
            showToast(`Could not copy ${label.toLowerCase()}`);
        }
    };

    const selectedCount = selectedIds.size;
    const hasFilters = Boolean(search.trim()) || sourceFilter !== "All sources" || relationshipFilter !== "All relationships" || dateFilter !== "All dates" || emailFilter !== "All emails" || segment !== "All contacts";
    const refreshContacts = async () => {
        const refreshed = await onRefresh();
        if (refreshed) {
            showToast("Contacts refreshed");
        } else {
            showToast("Unable to refresh contacts");
        }
    };

    return (
        <PageShell
            title="Contacts"
            subtitle="Manage leads captured from your Instagram automations."
            tourKey="contacts"
            action={
                <div className="flex flex-col gap-2 sm:flex-row">
                    <SecondaryButton onClick={refreshContacts}>
                        <RefreshCw className={cx("h-4 w-4", loading && "animate-spin")} />
                        {loading ? "Refreshing..." : "Refresh Contacts"}
                    </SecondaryButton>
                    <PrimaryButton onClick={() => exportContacts("filtered")}>
                        {accountPlan.featureAccess.exportCsv ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                        {accountPlan.featureAccess.exportCsv ? "Export CSV" : "Upgrade to Pro"}
                    </PrimaryButton>
                </div>
            }
        >
            <div data-tour="contacts-stats" className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
                {stats.map((stat) => <ContactStatCard key={stat.label} {...stat} />)}
            </div>

            <section data-tour="contacts-filters" className="space-y-3 rounded-card border border-white bg-white p-4 shadow-raised">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                    <SearchBox value={search} onChange={onSearch} placeholder="Search contacts by name, username, or email..." />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
                        <ContactSelect value={sourceFilter} onChange={setSourceFilter} options={["All sources", "Direct DM", "Automation name", "Comment keyword", "Story reply", "Live comment"]} />
                        <ContactSelect value={relationshipFilter} onChange={setRelationshipFilter} options={["All relationships", "You Follow", "Follows You", "Mutual", "Unknown"]} />
                        <ContactSelect value={dateFilter} onChange={setDateFilter} options={["All dates", "Today", "This week", "This month"]} />
                        <ContactSelect value={emailFilter} onChange={setEmailFilter} options={["All emails", "Has email", "No email"]} />
                        <button onClick={resetFilters} className="inline-flex h-11 items-center justify-center gap-2 rounded-card border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
                            <X className="h-4 w-4" />
                            Reset
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                        {["All contacts", "New contacts", "With email", "From automations", "Active today", "No email"].map((item) => (
                            <button
                                key={item}
                                onClick={() => setSegment(item)}
                                className={cx(
                                    "inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold transition",
                                    segment === item
                                        ? "premium-button text-white"
                                        : "bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:bg-white hover:text-slate-900"
                                )}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                    <p className="text-xs font-bold text-slate-500">
                        {selectedCount ? `${selectedCount} selected` : `${filteredContacts.length} contacts shown`}
                    </p>
                </div>

                {selectedCount > 0 && (
                    <div className="flex flex-col gap-2 rounded-card border border-brand/15 bg-brand-soft p-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-semibold text-brand">{selectedCount} contact{selectedCount === 1 ? "" : "s"} selected</p>
                        <div className="flex flex-wrap gap-2">
                            <button onClick={() => exportContacts("selected")} className="inline-flex h-9 items-center justify-center gap-2 rounded-control bg-brand px-3 text-xs font-semibold text-white transition hover:bg-brand-hover">
                                {accountPlan.featureAccess.exportCsv ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                                {accountPlan.featureAccess.exportCsv ? "Export selected" : "Upgrade to export"}
                            </button>
                            <button onClick={() => setSelectedIds(new Set<string>())} className="inline-flex h-9 items-center justify-center rounded-control bg-white px-3 text-xs font-semibold text-slate-600 ring-1 ring-brand/15 transition hover:bg-slate-50">
                                Clear selection
                            </button>
                        </div>
                    </div>
                )}
            </section>

            <section data-tour="contacts-table" className="rounded-card border border-white bg-white shadow-raised">
                <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-950">Captured leads</h2>
                        <p className="text-sm font-semibold text-slate-500">A lightweight Instagram CRM for every lead DM-GENIE captures.</p>
                    </div>
                    <button onClick={() => exportContacts("all")} className="inline-flex h-9 items-center justify-center gap-2 rounded-control bg-slate-50 px-3 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-white">
                        {accountPlan.featureAccess.exportCsv ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {accountPlan.featureAccess.exportCsv ? "Export all" : "Upgrade to export"}
                    </button>
                </div>

                {loading && !contacts.length ? (
                    <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, index) => (
                            <SkeletonCard key={index} rows={3} showIcon />
                        ))}
                    </div>
                ) : !contacts.length ? (
                    <div className="p-4">
                        <EmptyState
                            icon={<Users className="h-6 w-6" />}
                            title="No contacts yet"
                            copy="Contacts captured from your Instagram automations will appear here."
                            action="Create Automation"
                            onAction={() => onNavigate("automations")}
                        />
                    </div>
                ) : !filteredContacts.length ? (
                    <div className="p-4">
                        <EmptyState
                            icon={<Search className="h-6 w-6" />}
                            title="No matching contacts"
                            copy="Try changing your search or filters."
                            action={hasFilters ? "Clear filters" : undefined}
                            onAction={hasFilters ? resetFilters : undefined}
                        />
                    </div>
                ) : (
                    <>
                        <div className="hidden overflow-x-auto lg:block">
                            <table className="w-full min-w-[1040px] text-left">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                                        <th className="w-10 px-4 py-3">
                                            <input
                                                type="checkbox"
                                                checked={pageSelected}
                                                onChange={toggleVisibleSelection}
                                                className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
                                            />
                                        </th>
                                        {["Contact", "Email", "Source", "Relationship", "Tags", "Last Interaction", "Joined", "Actions"].map((head) => <th key={head} className="px-3 py-3">{head}</th>)}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {pageContacts.map((contact) => (
                                        <ContactTableRow
                                            key={contact.id}
                                            contact={contact}
                                            selected={selectedIds.has(contact.id)}
                                            onSelect={() => toggleContactSelection(contact.id)}
                                            onOpen={() => setSelectedContact(contact)}
                                            onCopyEmail={() => copyText(contact.email, "Email")}
                                        />
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="grid gap-3 p-4 lg:hidden">
                            {pageContacts.map((contact) => (
                                <ContactMobileCard
                                    key={contact.id}
                                    contact={contact}
                                    selected={selectedIds.has(contact.id)}
                                    onSelect={() => toggleContactSelection(contact.id)}
                                    onOpen={() => setSelectedContact(contact)}
                                    onCopyEmail={() => copyText(contact.email, "Email")}
                                />
                            ))}
                        </div>

                        <div className="flex flex-col gap-3 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm font-bold text-slate-500">{rangeStart}-{rangeEnd} of {filteredContacts.length}</p>
                            <div className="flex flex-wrap items-center gap-2">
                                <GlideSelect
                                    options={[5, 10, 20].map((count) => ({ value: String(count), label: `${count} rows` }))}
                                    value={String(rowsPerPage)}
                                    onChange={(value: string) => setRowsPerPage(Number(value))}
                                    size="md"
                                    menuWidth={120}
                                    placement="top"
                                    ariaLabel="Rows per page"
                                />
                                <button
                                    disabled={currentPage <= 1}
                                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                    className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                    Previous
                                </button>
                                <span className="rounded-full bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500 ring-1 ring-slate-200">Page {currentPage} of {totalPages}</span>
                                <button
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                                    className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                    Next
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>

            <AnimatePresence>
                {selectedContact && (
                    <ContactDetailDrawer
                        contact={selectedContact}
                        onClose={() => setSelectedContact(null)}
                        onCopyEmail={() => copyText(selectedContact.email, "Email")}
                        onCopyUsername={() => copyText(selectedContact.username, "Username")}
                        onExport={() => exportContact(selectedContact)}
                    />
                )}
            </AnimatePresence>

        </PageShell>
    );
}

function ContactStatCard({ label, value, helper, icon, tone }: { label: string; value: string; helper: string; icon: ReactNode; tone: string }) {
    const tones: Record<string, string> = {
        purple: "bg-brand-soft text-brand",
        green: "bg-emerald-50 text-emerald-600",
        blue: "bg-sky-50 text-sky-600",
        indigo: "bg-brand-soft text-brand",
        amber: "bg-amber-50 text-amber-600",
    };

    return (
        <div className="rounded-card border border-white bg-white p-3.5 shadow-rest">
            <div className="mb-3 flex items-center justify-between">
                <span className={cx("flex h-9 w-9 items-center justify-center rounded-control", tones[tone])}>{icon}</span>
                <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">CRM</span>
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{value}</h3>
            <p className="mt-1 text-xs font-bold text-slate-500">{helper}</p>
        </div>
    );
}

function ContactSelect({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: string[] }) {
    return <SelectBox value={value} onChange={onChange} options={options} />;
}

// ManyChat-style contact tags, derived from real attributes (no separate tags column
// exists in the data, so we surface status/engagement the same way ManyChat does).
function contactTags(contact: ContactRecord): { label: string; tone: string }[] {
    const tags: { label: string; tone: string }[] = [];
    if (hasCapturedEmail(contact)) tags.push({ label: "Lead", tone: "bg-emerald-50 text-emerald-700 ring-emerald-100" });
    const last = contact.lastInteractionAt || contact.joinedDate;
    if (isContactWithin(last, "Today")) tags.push({ label: "Active", tone: "bg-sky-50 text-sky-700 ring-sky-100" });
    if (isContactWithin(contact.joinedDate, "This week")) tags.push({ label: "New", tone: "bg-brand-soft text-brand-hover ring-brand/15" });
    if (contact.sourceType && contact.sourceType !== "Direct DM" && contact.sourceType !== "Unknown source") {
        tags.push({ label: "Automated", tone: "bg-brand-soft text-brand ring-brand/15" });
    }
    if (!tags.length) tags.push({ label: "Contact", tone: "bg-slate-100 text-slate-500 ring-slate-200" });
    return tags.slice(0, 3);
}

function ContactTags({ contact }: { contact: ContactRecord }) {
    return (
        <div className="flex max-w-[170px] flex-wrap gap-1">
            {contactTags(contact).map((tag) => (
                <span key={tag.label} className={cx("inline-flex h-5 items-center rounded-full px-2 text-[9px] font-semibold uppercase tracking-[0.05em] ring-1", tag.tone)}>{tag.label}</span>
            ))}
        </div>
    );
}

function ContactTableRow({
    contact,
    selected,
    onSelect,
    onOpen,
    onCopyEmail,
}: {
    contact: ContactRecord;
    selected: boolean;
    onSelect: () => void;
    onOpen: () => void;
    onCopyEmail: () => void;
}) {
    return (
        <tr onClick={onOpen} className="cursor-pointer transition hover:bg-slate-50/80">
            <td className="px-4 py-4" onClick={(event) => event.stopPropagation()}>
                <input
                    type="checkbox"
                    checked={selected}
                    onChange={onSelect}
                    className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
                />
            </td>
            <td className="px-3 py-4">
                <ContactIdentity contact={contact} />
            </td>
            <td className="px-3 py-4">
                <p className={cx("text-sm font-semibold", hasCapturedEmail(contact) ? "text-slate-700" : "text-slate-400")}>{safeText(contact.email, "No email captured")}</p>
            </td>
            <td className="px-3 py-4">
                <div className="max-w-[190px]">
                    <SourcePill source={contact.sourceType} />
                    <p className="mt-1 truncate text-xs font-semibold text-slate-500">{safeText(contact.source, "Unknown source")}</p>
                </div>
            </td>
            <td className="px-3 py-4"><RelationshipPill relationship={contact.relationship} /></td>
            <td className="px-3 py-4"><ContactTags contact={contact} /></td>
            <td className="px-3 py-4 text-sm font-bold text-slate-500">{safeText(contact.lastInteractionLabel, "Unknown")}</td>
            <td className="px-3 py-4 text-sm font-bold text-slate-500">{safeText(contact.joined, "Unknown")}</td>
            <td className="px-3 py-4">
                <div className="flex justify-end gap-1">
                    <IconButton title="View details" onClick={(event?: any) => { event?.stopPropagation?.(); onOpen(); }}><Eye className="h-4 w-4" /></IconButton>
                    <IconButton title="Copy email" onClick={(event?: any) => { event?.stopPropagation?.(); onCopyEmail(); }}><Copy className="h-4 w-4" /></IconButton>
                    <IconButton title="More actions"><MoreHorizontal className="h-4 w-4" /></IconButton>
                </div>
            </td>
        </tr>
    );
}

function ContactMobileCard({
    contact,
    selected,
    onSelect,
    onOpen,
    onCopyEmail,
}: {
    contact: ContactRecord;
    selected: boolean;
    onSelect: () => void;
    onOpen: () => void;
    onCopyEmail: () => void;
}) {
    return (
        <div className="rounded-card border border-slate-100 bg-white p-4 shadow-rest">
            <div className="flex items-start justify-between gap-3">
                <ContactIdentity contact={contact} />
                <input
                    type="checkbox"
                    checked={selected}
                    onChange={onSelect}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
                />
            </div>
            <div className="mt-4 grid gap-3 text-sm">
                <ContactInfoLine label="Email" value={safeText(contact.email, "No email captured")} muted={!hasCapturedEmail(contact)} />
                <ContactInfoLine label="Source" value={safeText(contact.source, "Unknown source")} />
                <ContactInfoLine label="Joined" value={safeText(contact.joined, "Unknown")} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
                <SourcePill source={contact.sourceType} />
                <RelationshipPill relationship={contact.relationship} />
                <ContactTags contact={contact} />
            </div>
            <div className="mt-4 flex gap-2">
                <button onClick={onOpen} className="fx-btn inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-control bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover">
                    <Eye className="h-4 w-4" />
                    View details
                </button>
                <button onClick={onCopyEmail} className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-slate-200 text-slate-500 transition hover:bg-slate-50">
                    <Copy className="h-4 w-4" />
                </button>
            </div>
        </div>
    );
}

function ContactIdentity({ contact }: { contact: ContactRecord }) {
    const initial = safeText(contact.name, contact.username).replace("@", "").charAt(0).toUpperCase() || "U";
    return (
        <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-brand text-sm font-semibold text-white">
                {contact.avatar ? <img src={contact.avatar} alt="" className="h-full w-full rounded-card object-cover" /> : initial}
            </span>
            <div className="min-w-0">
                <p className="truncate text-sm font-semibold capitalize text-slate-900">{safeText(contact.name, safeText(contact.username, "Unknown Instagram user"))}</p>
                <p className="truncate text-xs font-bold text-slate-500">{safeText(contact.username, "Unknown Instagram user")}</p>
            </div>
        </div>
    );
}

function ContactInfoLine({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</span>
            <span className={cx("min-w-0 truncate text-right text-xs font-semibold", muted ? "text-slate-400" : "text-slate-700")}>{value}</span>
        </div>
    );
}

function SourcePill({ source }: { source: ContactRecord["sourceType"] }) {
    const tone = source === "Direct DM"
        ? "bg-sky-50 text-sky-700 ring-sky-100"
        : source === "Story reply"
            ? "bg-brand-soft text-brand-hover ring-brand/15"
            : source === "Live comment"
                ? "bg-rose-50 text-rose-700 ring-rose-100"
                : source === "Unknown source"
                    ? "bg-slate-100 text-slate-500 ring-slate-200"
                    : "bg-brand-soft text-brand ring-brand/15";
    return <span className={cx("inline-flex h-6 items-center rounded-full px-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] ring-1", tone)}>{source}</span>;
}

function RelationshipPill({ relationship }: { relationship: ContactRecord["relationship"] }) {
    const tone = relationship === "Mutual"
        ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
        : relationship === "Follows You"
            ? "bg-brand-soft text-brand-hover ring-brand/15"
            : relationship === "You Follow"
                ? "bg-sky-50 text-sky-700 ring-sky-100"
                : "bg-slate-100 text-slate-500 ring-slate-200";
    return <span className={cx("inline-flex h-6 items-center rounded-full px-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] ring-1", tone)}>{relationship}</span>;
}

function ContactDetailDrawer({
    contact,
    onClose,
    onCopyEmail,
    onCopyUsername,
    onExport,
}: {
    contact: ContactRecord;
    onClose: () => void;
    onCopyEmail: () => void;
    onCopyUsername: () => void;
    onExport: () => void;
}) {
    return (
        <div className="fixed inset-0 z-50">
            <motion.button
                aria-label="Close contact details"
                className="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
            />
            <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 260 }}
                className="absolute right-0 top-0 flex h-full w-full max-w-[440px] flex-col overflow-y-auto bg-white shadow-overlay sm:rounded-l-panel"
            >
                <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/90 p-5 backdrop-blur">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">Contact details</p>
                            <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-slate-900">{safeText(contact.name, contact.username)}</h2>
                        </div>
                        <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-950">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <div className="space-y-4 p-5">
                    <div className="rounded-card border border-slate-100 bg-slate-50/70 p-4">
                        <ContactIdentity contact={contact} />
                        <div className="mt-4 flex flex-wrap gap-2">
                            <RelationshipPill relationship={contact.relationship} />
                            <SourcePill source={contact.sourceType} />
                        </div>
                    </div>

                    <div className="grid gap-3 rounded-card border border-slate-100 bg-white p-4 shadow-rest">
                        <DrawerInfo label="Instagram username" value={safeText(contact.username, "Unknown Instagram user")} />
                        <DrawerInfo label="Email" value={safeText(contact.email, "No email captured")} muted={!hasCapturedEmail(contact)} />
                        <DrawerInfo label="Source" value={safeText(contact.source, "Unknown source")} />
                        <DrawerInfo label="Joined" value={safeText(contact.joined, "Unknown")} />
                        <DrawerInfo label="Last interaction" value={safeText(contact.lastInteractionLabel, "Unknown")} />
                    </div>

                    <div className="rounded-card border border-slate-100 bg-white p-4 shadow-rest">
                        <h3 className="text-sm font-semibold text-slate-900">Captured data</h3>
                        <div className="mt-3 grid gap-2">
                            {contact.capturedFields.map((field) => (
                                <div key={field.label} className="flex items-center justify-between gap-3 rounded-control bg-slate-50 px-3 py-2">
                                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{field.label}</span>
                                    <span className="min-w-0 truncate text-right text-xs font-semibold text-slate-700">{safeText(field.value, "Unknown")}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-card border border-slate-100 bg-white p-4 shadow-rest">
                        <h3 className="text-sm font-semibold text-slate-900">Recent activity</h3>
                        <div className="mt-4 space-y-4">
                            {contact.timeline.map((item, index) => (
                                <div key={`${item.label}-${index}`} className="flex gap-3">
                                    <span className={cx("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", contactTimelineTone(item.tone))} />
                                    <div>
                                        <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                                        <p className="mt-0.5 text-xs font-bold text-slate-400">{item.time}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <button onClick={onCopyUsername} className="inline-flex h-11 items-center justify-center gap-2 rounded-card border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                            <Copy className="h-4 w-4" />
                            Copy username
                        </button>
                        <button onClick={onCopyEmail} className="inline-flex h-11 items-center justify-center gap-2 rounded-card border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                            <Mail className="h-4 w-4" />
                            Copy email
                        </button>
                        <button onClick={onExport} className="fx-btn inline-flex h-11 items-center justify-center gap-2 rounded-card bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover">
                            <Download className="h-4 w-4" />
                            Export contact
                        </button>
                        {contact.profileUrl && (
                            <a href={contact.profileUrl} target="_blank" rel="noreferrer" className="fx-btn fx-btn-dark inline-flex h-11 items-center justify-center gap-2 rounded-card bg-slate-950 text-sm font-semibold text-white transition hover:bg-slate-800">
                                <ExternalLink className="h-4 w-4" />
                                Open Instagram profile
                            </a>
                        )}
                    </div>
                </div>
            </motion.aside>
        </div>
    );
}

function DrawerInfo({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</span>
            <span className={cx("min-w-0 truncate text-right text-sm font-semibold", muted ? "text-slate-400" : "text-slate-700")}>{value}</span>
        </div>
    );
}

function safeText(value: string | undefined | null, fallback = "Unknown") {
    if (!value || value === "null" || value === "undefined" || value === "@n/a") return fallback;
    return value;
}

function hasCapturedEmail(contact: ContactRecord) {
    return Boolean(contact.email && contact.email !== "No email captured");
}

function isContactWithin(joinedDate: string, range: string) {
    const date = new Date(joinedDate);
    if (Number.isNaN(date.getTime())) return false;
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (range === "Today") return date.toDateString() === now.toDateString();
    if (range === "This week") return diff <= 7 * 86400000;
    if (range === "This month") return diff <= 30 * 86400000;
    return true;
}

function buildContactsCsv(rows: ContactRecord[]) {
    const headers = ["Name", "Username", "Email", "Source", "Relationship", "Last Interaction", "Joined Date"];
    const body = rows.map((contact) => [
        safeText(contact.name, safeText(contact.username, "Unknown Instagram user")),
        safeText(contact.username, "Unknown Instagram user"),
        hasCapturedEmail(contact) ? contact.email : "",
        safeText(contact.source, "Unknown source"),
        safeText(contact.relationship, "Unknown"),
        safeText(contact.lastInteractionLabel, "Unknown"),
        safeText(contact.joined, "Unknown"),
    ].map(csvEscape).join(","));
    return [headers.join(","), ...body].join("\n");
}

function csvEscape(value: string) {
    return `"${String(value).replace(/"/g, '""')}"`;
}

function contactTimelineTone(tone: "purple" | "green" | "amber" | "slate") {
    const tones = {
        purple: "bg-brand",
        green: "bg-emerald-500",
        amber: "bg-amber-500",
        slate: "bg-slate-400",
    };
    return tones[tone];
}

function InboxPage({ activity }: { activity: LogEntry[] }) {
    return (
        <PageShell title="Inbox" subtitle="A unified conversation inbox for Instagram DMs is coming soon." tourKey="inbox">
            <section className="relative overflow-hidden rounded-card border border-white bg-white p-6 shadow-raised sm:p-8">
                <div className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
                    <span className="inline-flex h-8 items-center rounded-full bg-brand-soft px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand ring-1 ring-brand/15">
                        Coming soon
                    </span>
                    <span className="mt-6 flex h-16 w-16 items-center justify-center rounded-card bg-slate-950 text-white shadow-raised">
                        <Inbox className="h-7 w-7" />
                    </span>
                    <h2 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-3xl">DM-GENIE Inbox is being prepared</h2>
                    <p className="mt-3 max-w-xl text-sm font-semibold leading-6 text-slate-500">
                        Soon you will be able to see Instagram conversations, automation replies, lead captures, and follow-ups in one clean workspace.
                    </p>

                    <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
                        {[
                            { label: "Unified DM view", icon: <MessageCircle className="h-4 w-4" /> },
                            { label: "Automation history", icon: <Bot className="h-4 w-4" /> },
                            { label: "Lead follow-ups", icon: <UserPlus className="h-4 w-4" /> },
                        ].map((item) => (
                            <div key={item.label} className="rounded-card border border-slate-100 bg-slate-50/70 p-3 text-left">
                                <span className="flex h-9 w-9 items-center justify-center rounded-control bg-white text-brand shadow-rest ring-1 ring-slate-100">
                                    {item.icon}
                                </span>
                                <p className="mt-3 text-sm font-semibold text-slate-900">{item.label}</p>
                            </div>
                        ))}
                    </div>

                    <div className="mt-7 flex flex-col gap-2 sm:flex-row">
                        <Link to="/pricing" className="fx-btn inline-flex h-11 items-center justify-center gap-2 rounded-card bg-brand px-4 text-sm font-semibold text-white shadow-raised transition hover:bg-brand-hover">
                            <Crown className="h-4 w-4" />
                            Get ready with Pro
                        </Link>
                        <button className="inline-flex h-11 items-center justify-center gap-2 rounded-card border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                            <Bell className="h-4 w-4" />
                            Notify me
                        </button>
                    </div>
                </div>
            </section>
        </PageShell>
    );
}

type AnalyticsTab = "Performance" | "Activity Log" | "Account Performance" | "Audience Insights";
type AnalyticsAutomationRow = {
    id: number;
    name: string;
    description: string;
    trigger: string;
    keywords: string[];
    dms: number;
    status: "Live" | "Paused";
    modified: string;
};
type AnalyticsActivityEvent = {
    id: string;
    type: "DM sent" | "Link clicked" | "Lead captured" | "Failed DM";
    user: string;
    automation: string;
    keyword: string;
    status: "Delivered" | "Clicked" | "Captured" | "Failed";
    timestamp: string;
    errorReason?: string;
    suggestedFix?: string;
};
type AudienceUserRow = {
    id: string;
    username: string;
    name: string;
    comments: number;
    lastComment: string;
    topKeyword: string;
    sourceAutomation: string;
    leads: number;
    clicked: boolean;
};

function AnalyticsPage({
    stats,
    leadsCollected,
    deliveryRate,
    triggers,
    activity,
    onNavigate,
    accountPlan,
    onUpgrade,
    onRefresh,
    onReconnect,
}: {
    stats: Stats;
    leadsCollected: number;
    deliveryRate: number | null;
    triggers: Trigger[];
    activity: LogEntry[];
    onNavigate: (tab: Tab) => void;
    accountPlan: AccountPlanState;
    onUpgrade: () => void;
    onRefresh: () => Promise<void> | void;
    onReconnect: () => Promise<void> | void;
}) {
    const [activeTab, setActiveTab] = useState<AnalyticsTab>("Performance");
    const [automationSort, setAutomationSort] = useState("Sort by DMs sent");
    const [automationStatus, setAutomationStatus] = useState("All statuses");
    const [automationTrigger, setAutomationTrigger] = useState("All triggers");
    const [selectedAutomation, setSelectedAutomation] = useState<AnalyticsAutomationRow | null>(null);
    const [activityType, setActivityType] = useState("All events");
    const [activityAutomation, setActivityAutomation] = useState("All automations");
    const [audienceSegment, setAudienceSegment] = useState("Top commenters");
    const [audienceAutomation, setAudienceAutomation] = useState("All Automations");
    const [refreshing, setRefreshing] = useState(false);

    const showToast = notify;

    const automationRows = useMemo(() => buildAutomationAnalyticsRows(triggers), [triggers]);
    const activityEvents = useMemo(() => buildAnalyticsActivityEvents(activity, automationRows), [activity, automationRows]);
    const audienceRows = useMemo(() => buildAudienceRows(activity, automationRows), [activity, automationRows]);

    const visibleAutomationRows = useMemo(() => {
        let rows = automationRows.filter((row) => {
            const statusOk = automationStatus === "All statuses" || row.status === automationStatus;
            const triggerOk = automationTrigger === "All triggers" || row.trigger === automationTrigger;
            return statusOk && triggerOk;
        });
        rows = [...rows].sort((a, b) => {
            if (automationSort === "Sort by newest") return b.id - a.id;
            return b.dms - a.dms;
        });
        return rows;
    }, [automationRows, automationSort, automationStatus, automationTrigger]);

    const visibleActivityEvents = useMemo(() => {
        return activityEvents.filter((event) => {
            const eventOk = activityType === "All events" || event.type === activityType;
            const automationOk = activityAutomation === "All automations" || event.automation === activityAutomation;
            return eventOk && automationOk;
        });
    }, [activityEvents, activityType, activityAutomation]);

    const visibleAudienceRows = useMemo(() => {
        let rows = audienceRows.filter((row) => audienceAutomation === "All Automations" || row.sourceAutomation === audienceAutomation);
        if (audienceSegment === "Most recent commenters") rows = [...rows].sort((a, b) => a.lastComment.localeCompare(b.lastComment));
        if (audienceSegment === "Leads captured") rows = rows.filter((row) => row.leads > 0);
        if (audienceSegment === "Superfans") rows = rows.filter((row) => row.comments >= 2);
        return rows;
    }, [audienceRows, audienceAutomation, audienceSegment]);

    // All-time totals straight from the server. There is no per-period data yet, so no date filter.
    const periodMetrics = {
        dmsSent: safeNumber(stats.totalDmsSent),
        linksSent: safeNumber(stats.totalLinksSent),
        leads: safeNumber(leadsCollected),
        deliveryRate,
        failed: safeNumber(stats.failedDms),
        activeAutomations: triggers.filter((trigger) => trigger.enabled).length,
    };

    const bestAutomation = automationRows[0];
    const analyticsLocked = !accountPlan.featureAccess.advancedAnalytics;
    const exportLocked = !accountPlan.featureAccess.exportCsv;

    const exportPerformance = () => {
        if (exportLocked) {
            showToast("Upgrade to Pro to unlock this feature.");
            onUpgrade();
            return;
        }
        if (!visibleAutomationRows.length) {
            showToast("No analytics available to export.");
            return;
        }
        downloadCsv("dmgennie-automation-performance.csv", buildAutomationPerformanceCsv(visibleAutomationRows));
        showToast("Analytics exported successfully.");
    };

    const exportActivity = () => {
        if (exportLocked) {
            showToast("Upgrade to Pro to unlock this feature.");
            onUpgrade();
            return;
        }
        if (!visibleActivityEvents.length) {
            showToast("No activity available to export.");
            return;
        }
        downloadCsv("dmgennie-activity-log.csv", buildActivityCsv(visibleActivityEvents));
        showToast("Activity log exported successfully.");
    };

    return (
        <PageShell
            title="Analytics"
            subtitle="Track your Instagram automation performance and recent activity."
            tourKey="analytics"
            action={
                <div className="flex flex-wrap items-center gap-2">
                    <SecondaryButton onClick={async () => { setRefreshing(true); try { await onRefresh(); showToast("Analytics refreshed."); } finally { setRefreshing(false); } }}><RefreshCw className={cx("h-4 w-4", refreshing && "animate-spin")} /> {refreshing ? "Refreshing..." : "Refresh"}</SecondaryButton>
                    <PrimaryButton onClick={activeTab === "Activity Log" ? exportActivity : exportPerformance} compact>{exportLocked ? <Lock className="h-4 w-4" /> : <Download className="h-4 w-4" />} {exportLocked ? "Upgrade to export" : "Export CSV"}</PrimaryButton>
                </div>
            }
        >
            <div data-tour="analytics-tabs" className="flex gap-2 overflow-x-auto rounded-card border border-white bg-white p-1.5 shadow-raised">
                {(["Performance", "Activity Log", "Account Performance", "Audience Insights"] as AnalyticsTab[]).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => {
                            if (analyticsLocked && tab !== "Performance") {
                                showToast("Upgrade to Pro to unlock advanced analytics.");
                                onUpgrade();
                                return;
                            }
                            setActiveTab(tab);
                        }}
                        className={cx(
                            "whitespace-nowrap rounded-control px-4 py-2.5 text-sm font-semibold transition",
                            activeTab === tab ? "premium-button text-white" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950"
                        )}
                    >
                        <span className="inline-flex items-center gap-2">{tab}{analyticsLocked && tab !== "Performance" && <Lock className="h-3.5 w-3.5" />}</span>
                    </button>
                ))}
            </div>

            {activeTab === "Performance" && (
                <div className="space-y-4">
                    <div data-tour="analytics-metrics" className="grid grid-cols-[repeat(auto-fit,minmax(155px,1fr))] gap-3">
                        <AnalyticsMetricCard icon={<Send className="h-5 w-5" />} label="DMs Sent" value={formatMetric(periodMetrics.dmsSent)} change="All time" tone="purple" />
                        <AnalyticsMetricCard icon={<MousePointerClick className="h-5 w-5" />} label="Links Sent" value={formatMetric(periodMetrics.linksSent)} change="DMs that included a link" tone="blue" />
                        <AnalyticsMetricCard icon={<UserPlus className="h-5 w-5" />} label="Leads Captured" value={formatMetric(periodMetrics.leads)} change="Captured contacts" tone="green" />
                        <AnalyticsMetricCard icon={<CheckCircle2 className="h-5 w-5" />} label="Delivery Rate" value={formatPercent(periodMetrics.deliveryRate)} change={periodMetrics.deliveryRate === null ? "No messages sent yet" : "Successful sends"} tone="green" />
                        <AnalyticsMetricCard icon={<AlertTriangle className="h-5 w-5" />} label="Failed Messages" value={formatMetric(periodMetrics.failed)} change="Needs review only if rising" tone="amber" />
                        <AnalyticsMetricCard icon={<Bot className="h-5 w-5" />} label="Active Automations" value={formatMetric(periodMetrics.activeAutomations)} change="Live automations" tone="purple" />
                    </div>

                    {analyticsLocked ? (
                        <ProLockPanel
                            title="Advanced analytics are available on Pro."
                            copy="Upgrade to unlock charts, automation performance, content performance, audience insights, and CSV exports."
                            cta="Upgrade to Pro"
                            onUpgrade={onUpgrade}
                        />
                    ) : (
                        <>
                    <Panel
                        title="Automation Performance"
                        action={
                            <div className="flex flex-wrap gap-2">
                                <SelectBox value={automationSort} onChange={setAutomationSort} options={["Sort by DMs sent", "Sort by newest"]} />
                                <SelectBox value={automationStatus} onChange={setAutomationStatus} options={["All statuses", "Live", "Paused"]} />
                                <SelectBox value={automationTrigger} onChange={setAutomationTrigger} options={["All triggers", "Post or Reel comment", "DM keyword", "Story reply", "Live comment"]} />
                            </div>
                        }
                    >
                        {visibleAutomationRows.length ? (
                            <>
                                <div className="hidden overflow-x-auto lg:block">
                                    <table className="w-full min-w-[640px] text-left">
                                        <thead>
                                            <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                                                <th className="px-3 py-3">Automation</th>
                                                <th className="px-3 py-3">Trigger</th>
                                                <th className="px-3 py-3">Keywords</th>
                                                <th className="px-3 py-3 text-right">DMs</th>
                                                <th className="px-3 py-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {visibleAutomationRows.map((row) => (
                                                <tr key={row.id} onClick={() => setSelectedAutomation(row)} className="cursor-pointer transition hover:bg-slate-50">
                                                    <td className="px-3 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand"><Bot className="h-5 w-5" /></span>
                                                            <span className="min-w-0">
                                                                <span className="block truncate text-sm font-semibold text-slate-950">{row.name}</span>
                                                                <span className="block max-w-[260px] truncate text-xs font-semibold text-slate-500">{row.description}</span>
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-4 text-sm font-bold text-slate-600">{row.trigger}</td>
                                                    <td className="px-3 py-4">
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {row.keywords.map((keyword) => <span key={keyword} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">+{keyword}</span>)}
                                                        </div>
                                                    </td>
                                                    <AnalyticsNumberCell value={row.dms} />
                                                    <td className="px-3 py-4"><StatusBadge status={row.status} /></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="grid gap-3 lg:hidden">
                                    {visibleAutomationRows.map((row) => (
                                        <button key={row.id} onClick={() => setSelectedAutomation(row)} className="rounded-card border border-slate-100 bg-white p-4 text-left shadow-rest transition hover:shadow-rest">
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <p className="font-semibold text-slate-950">{row.name}</p>
                                                    <p className="mt-1 text-sm font-semibold text-slate-500">{row.trigger}</p>
                                                </div>
                                                <StatusBadge status={row.status} />
                                            </div>
                                            <div className="mt-4 grid grid-cols-1 gap-2 text-center">
                                                <CompactStat label="DMs" value={formatMetric(row.dms)} />
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <EmptyState icon={<Bot className="h-6 w-6" />} title="No automation data yet" copy="Create and launch an automation to start tracking performance." action="Create Automation" onAction={() => onNavigate("automations")} />
                        )}
                    </Panel>


                    <Panel title="Performance insights">
                        <div className="grid gap-3 md:grid-cols-2">
                            <InsightRow icon={<TrophyIcon />} title="Best performing automation" value={bestAutomation?.name || "No automation yet"} copy={bestAutomation ? `${formatMetric(bestAutomation.dms)} DMs sent` : "Launch an automation to identify a winner."} />
                            <InsightRow icon={<CheckCircle2 className="h-4 w-4" />} title="Delivery rate" value={formatPercent(periodMetrics.deliveryRate)} copy="Successful sends divided by DM attempts." />
                        </div>
                    </Panel>
                        </>
                    )}
                </div>
            )}

            {activeTab === "Activity Log" && (
                <div className="space-y-4">
                    <Panel
                        title="Recent Automation Activity"
                        action={
                            <div className="flex flex-wrap gap-2">
                                <SelectBox value={activityType} onChange={setActivityType} options={["All events", "DM sent", "Lead captured", "Failed DM"]} />
                                <SelectBox value={activityAutomation} onChange={setActivityAutomation} options={["All automations", ...automationRows.map((row) => row.name)]} />
                                <PrimaryButton onClick={exportActivity} compact><Download className="h-4 w-4" /> Export activity</PrimaryButton>
                            </div>
                        }
                    >
                        {visibleActivityEvents.some((event) => event.type === "Failed DM") && <FailedDmHelpCard />}
                        <div className="mt-4 grid gap-2">
                            {visibleActivityEvents.length ? visibleActivityEvents.map((event) => (
                                <ActivityEventRow key={event.id} event={event} onCopy={() => { navigator.clipboard?.writeText(`${event.type} - ${event.user}`); showToast("Activity copied."); }} />
                            )) : (
                                <EmptyState icon={<Activity className="h-6 w-6" />} title="No activity yet" copy="Once your automations start sending DMs, activity will appear here." />
                            )}
                        </div>
                    </Panel>
                </div>
            )}

            {activeTab === "Account Performance" && (
                <div className="space-y-4">
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(165px,1fr))] gap-3">
                        <AnalyticsMetricCard icon={<Users className="h-5 w-5" />} label="Total Followers" value={typeof stats.followers === "number" ? formatMetric(stats.followers) : "—"} change={typeof stats.followers === "number" ? "Current Instagram count" : "Connect Instagram to sync"} tone="blue" />
                        <AnalyticsMetricCard icon={<TrendingUp className="h-5 w-5" />} label="New Followers" value="—" change="Requires Instagram insights sync" tone="green" />
                        <AnalyticsMetricCard icon={<ChevronDown className="h-5 w-5" />} label="Unfollowers" value="—" change="Requires Instagram insights sync" tone="amber" />
                        <AnalyticsMetricCard icon={<Activity className="h-5 w-5" />} label="Net Growth" value="—" change="Requires Instagram insights sync" tone="purple" />
                        <AnalyticsMetricCard icon={<MousePointerClick className="h-5 w-5" />} label="Replies & Links Sent" value={formatMetric(Math.max(0, stats.totalLinksSent + stats.totalPublicReplies))} change="Public replies plus link DMs" tone="blue" />
                    </div>
                    <div>
                        <Panel title="Account insights availability">
                            <div className="rounded-card border border-amber-100 bg-amber-50/70 p-4">
                                <div className="flex gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-white text-amber-600 shadow-rest"><AlertTriangle className="h-5 w-5" /></span>
                                    <div>
                                        <h3 className="font-semibold text-slate-950">Account insights unavailable</h3>
                                        <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">Instagram may require additional permissions or enough account activity to show deeper account-level insights.</p>
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            <PrimaryButton compact onClick={() => void onReconnect()}><Instagram className="h-4 w-4" /> Reconnect Instagram</PrimaryButton>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Panel>
                    </div>
                </div>
            )}

            {activeTab === "Audience Insights" && (
                <div className="space-y-4">
                    <Panel
                        title="Audience Insights"
                        action={
                            <div className="flex flex-wrap gap-2">
                                <SelectBox value={audienceAutomation} onChange={setAudienceAutomation} options={["All Automations", ...automationRows.map((row) => row.name)]} />
                                <SelectBox value={audienceSegment} onChange={setAudienceSegment} options={["Top commenters", "Most recent commenters", "Leads captured", "Superfans"]} />
                            </div>
                        }
                    >
                        <p className="-mt-2 mb-4 text-sm font-semibold text-slate-500">Discover your top commenters, superfans, and most engaged users.</p>
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3">
                            <CompactInsight label="Total Comments" value={formatMetric(audienceRows.reduce((sum, row) => sum + row.comments, 0))} />
                            <CompactInsight label="Unique Commenters" value={formatMetric(audienceRows.length)} />
                            <CompactInsight label="Avg Comments/User" value={audienceRows.length ? (audienceRows.reduce((sum, row) => sum + row.comments, 0) / audienceRows.length).toFixed(1) : "0"} />
                            <CompactInsight label="Repeat Commenters" value={formatMetric(audienceRows.filter((row) => row.comments > 1).length)} />
                            <CompactInsight label="Superfans" value={formatMetric(audienceRows.filter((row) => row.comments >= 2).length)} />
                        </div>
                    </Panel>

                    <div className="grid gap-4 xl:grid-cols-[1fr_0.75fr]">
                        <Panel title={audienceSegment}>
                            {visibleAudienceRows.length ? (
                                <div className="grid gap-2">
                                    {visibleAudienceRows.map((row) => <AudienceRow key={row.id} row={row} />)}
                                </div>
                            ) : (
                                <EmptyState icon={<Users className="h-6 w-6" />} title="No commenters found" copy="Select automations or wait for users to engage with your content." />
                            )}
                        </Panel>
                        <Panel title="Superfans">
                            {audienceRows.filter((row) => row.comments >= 2).length ? (
                                <div className="space-y-3">
                                    {audienceRows.filter((row) => row.comments >= 2).slice(0, 4).map((row) => (
                                        <div key={row.id} className="rounded-card border border-slate-100 bg-slate-50/70 p-3">
                                            <div className="flex items-center gap-3">
                                                <FallbackAvatar value={row.username} />
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold text-slate-950">{row.username}</p>
                                                    <p className="text-xs font-semibold text-slate-500">{row.comments} comments this period</p>
                                                </div>
                                                <SmallBadge label="Superfan" tone="gold" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <EmptyState icon={<Users className="h-6 w-6" />} title="No superfans yet" copy="Superfans will appear after users repeatedly engage with your automations." />
                            )}
                        </Panel>
                    </div>
                </div>
            )}

            {selectedAutomation && (
                <AutomationAnalyticsDrawer
                    row={selectedAutomation}
                    onClose={() => setSelectedAutomation(null)}
                    onEdit={() => { setSelectedAutomation(null); onNavigate("automations"); }}
                    onContacts={() => { setSelectedAutomation(null); onNavigate("contacts"); }}
                    onExport={() => {
                        downloadCsv("dmgennie-automation-report.csv", buildAutomationPerformanceCsv([selectedAutomation]));
                        showToast("Analytics exported successfully.");
                    }}
                />
            )}

        </PageShell>
    );
}

function AnalyticsMetricCard({ icon, label, value, change, tone }: { icon: ReactNode; label: string; value: string; change: string; tone: "purple" | "green" | "blue" | "amber" }) {
    const tones = {
        purple: "bg-brand-soft text-brand",
        green: "bg-emerald-50 text-emerald-600",
        blue: "bg-sky-50 text-sky-600",
        amber: "bg-amber-50 text-amber-600",
    };
    return (
        <div className="rounded-card border border-white bg-white p-4 shadow-raised transition hover:shadow-raised">
            <div className="flex items-start justify-between gap-3">
                <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-card", tones[tone])}>{icon}</span>
                <span className="rounded-full bg-slate-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">Live</span>
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{value}</h3>
            <p className="mt-1 text-xs font-bold text-slate-500">{change}</p>
        </div>
    );
}

function ProLockPanel({ title, copy, cta, onUpgrade }: { title: string; copy: string; cta: string; onUpgrade: () => void }) {
    return (
        <Panel>
            <div className="flex flex-col gap-4 rounded-card border border-brand/20 bg-brand-soft/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-white text-brand shadow-rest ring-1 ring-brand/20">
                        <Lock className="h-5 w-5" />
                    </span>
                    <div>
                        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                        <p className="mt-1 max-w-2xl text-sm font-semibold leading-6 text-slate-500">{copy}</p>
                    </div>
                </div>
                <button onClick={onUpgrade} className={cx("inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold", goldCtaCls)}>
                    <Crown className={cx("h-4 w-4", goldCrownCls)} />
                    {cta}
                </button>
            </div>
        </Panel>
    );
}

function AnalyticsNumberCell({ value }: { value: number }) {
    return <td className="px-3 py-4 text-right text-sm font-semibold text-slate-700">{formatMetric(value)}</td>;
}

function CompactStat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-control bg-slate-50 p-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-950">{value}</p>
        </div>
    );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-control bg-slate-50 px-3 py-2 text-left md:text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{value}</p>
        </div>
    );
}

function InsightRow({ icon, title, value, copy }: { icon: ReactNode; title: string; value: string; copy: string }) {
    return (
        <div className="flex items-center gap-3 rounded-card border border-slate-100 bg-slate-50/70 p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-white text-brand shadow-rest">{icon}</span>
            <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{title}</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-950">{value}</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">{copy}</p>
            </div>
        </div>
    );
}

function TrophyIcon() {
    return <Crown className="h-4 w-4" />;
}

function FailedDmHelpCard() {
    const reasons = [
        "User does not follow you",
        "Rate limit exceeded",
        "24-hour window expired",
        "Instagram API permission issue",
        "Message blocked by Instagram",
    ];
    return (
        <div className="rounded-card border border-amber-100 bg-amber-50/70 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                    <h3 className="font-semibold text-slate-950">Troubleshooting Failed DMs</h3>
                    <p className="mt-1 text-sm font-semibold text-slate-600">Common reasons and what DM-GENIE can help you review.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {reasons.map((reason) => <span key={reason} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-100">{reason}</span>)}
                </div>
            </div>
        </div>
    );
}

function ActivityEventRow({ event, onCopy }: { event: AnalyticsActivityEvent; onCopy: () => void }) {
    const config = activityConfig(event.type);
    return (
        <div className="rounded-card border border-slate-100 bg-white p-3 transition hover:bg-slate-50">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-card", config.className)}>{config.icon}</span>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-950">{event.type} <span className="font-bold text-slate-500">to</span> {event.user}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500">{event.automation} · keyword +{event.keyword} · {event.timestamp}</p>
                        {event.errorReason && (
                            <p className="mt-2 rounded-control bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                                {event.errorReason}. {event.suggestedFix}
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", event.status === "Failed" ? "bg-rose-50 text-rose-700" : event.status === "Captured" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{event.status}</span>
                    <IconButton title="Copy event" onClick={onCopy}><Copy className="h-4 w-4" /></IconButton>
                </div>
            </div>
        </div>
    );
}

function CompactInsight({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-card border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
        </div>
    );
}

function AudienceRow({ row }: { row: AudienceUserRow }) {
    return (
        <div className="flex flex-col gap-3 rounded-card border border-slate-100 bg-white p-3 transition hover:bg-slate-50 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
                <FallbackAvatar value={row.username} />
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-950">{row.username}</p>
                    <p className="truncate text-xs font-semibold text-slate-500">{row.name} · top keyword +{row.topKeyword}</p>
                </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center md:w-[360px]">
                <MiniMetric label="Comments" value={formatMetric(row.comments)} />
                <MiniMetric label="Leads" value={formatMetric(row.leads)} />
                <MiniMetric label="Last" value={row.lastComment} />
            </div>
        </div>
    );
}

function FallbackAvatar({ value }: { value: string }) {
    const initial = safeText(value, "D").replace("@", "").charAt(0).toUpperCase() || "D";
    return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white shadow-rest">
            {initial}
        </span>
    );
}

function AutomationAnalyticsDrawer({
    row,
    onClose,
    onEdit,
    onContacts,
    onExport,
}: {
    row: AnalyticsAutomationRow;
    onClose: () => void;
    onEdit: () => void;
    onContacts: () => void;
    onExport: () => void;
}) {
    return (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/35 backdrop-blur-sm">
            <button aria-label="Close analytics drawer" className="absolute inset-0 cursor-default" onClick={onClose} />
            <motion.aside
                initial={{ x: 420, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 420, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute right-0 top-0 h-full w-full max-w-[440px] overflow-y-auto bg-white p-5 shadow-overlay"
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-400">Automation analytics</p>
                        <h2 className="mt-1 text-2xl font-semibold text-slate-950">{row.name}</h2>
                    </div>
                    <IconButton title="Close" onClick={onClose}><X className="h-5 w-5" /></IconButton>
                </div>

                <div className="mt-5 rounded-card border border-slate-100 bg-slate-50/70 p-4">
                    <div className="flex items-center justify-between">
                        <StatusBadge status={row.status} />
                        <span className="text-xs font-semibold text-slate-400">{row.modified}</span>
                    </div>
                    <p className="mt-4 text-sm font-semibold leading-6 text-slate-600">{row.description}</p>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3">
                    <CompactStat label="DMs sent" value={formatMetric(row.dms)} />
                </div>

                <div className="mt-4 space-y-3 rounded-card border border-slate-100 p-4">
                    <AnalyticsDetailRow label="Trigger type" value={row.trigger} />
                    <AnalyticsDetailRow label="Keywords" value={row.keywords.map((keyword) => `+${keyword}`).join(", ") || "Any keyword"} />
                    <AnalyticsDetailRow label="Last modified" value={row.modified} />
                </div>


                <div className="mt-5 grid gap-2">
                    <PrimaryButton onClick={onEdit}><PenLine className="h-4 w-4" /> Edit automation</PrimaryButton>
                    <SecondaryButton onClick={onContacts}><Users className="h-4 w-4" /> View contacts from this automation</SecondaryButton>
                    <SecondaryButton onClick={onExport}><Download className="h-4 w-4" /> Export report</SecondaryButton>
                </div>
            </motion.aside>
        </div>
    );
}

function AnalyticsDetailRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-start justify-between gap-4">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</span>
            <span className="max-w-[220px] text-right text-sm font-semibold text-slate-700">{safeText(value)}</span>
        </div>
    );
}

function activityConfig(type: AnalyticsActivityEvent["type"]) {
    if (type === "Link clicked") return { icon: <MousePointerClick className="h-5 w-5" />, className: "bg-sky-50 text-sky-600" };
    if (type === "Lead captured") return { icon: <UserPlus className="h-5 w-5" />, className: "bg-emerald-50 text-emerald-600" };
    if (type === "Failed DM") return { icon: <AlertTriangle className="h-5 w-5" />, className: "bg-rose-50 text-rose-600" };
    return { icon: <Send className="h-5 w-5" />, className: "bg-brand-soft text-brand" };
}

function buildAutomationAnalyticsRows(triggers: Trigger[]): AnalyticsAutomationRow[] {
    return triggers.map((trigger): AnalyticsAutomationRow => {
        const keyword = normalizeKeyword(trigger.keyword || "link");
        return {
            id: trigger.id,
            name: `Auto DM for "${keyword}"`,
            description: safeText(trigger.replyMessage, "Automated Instagram response."),
            trigger: trigger.triggerType || "Post or Reel comment",
            keywords: [keyword],
            dms: safeNumber(trigger.dmsSent),
            status: trigger.enabled ? "Live" : "Paused",
            modified: trigger.modifiedAt ? new Date(trigger.modifiedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Unknown",
        };
    }).sort((a, b) => b.dms - a.dms);
}

function buildAnalyticsActivityEvents(activity: LogEntry[], automations: AnalyticsAutomationRow[]): AnalyticsActivityEvent[] {
    if (!activity.length) return [];
    const rows: AnalyticsActivityEvent[] = [];
    activity.forEach((entry) => {
        const automation = automations.find((item) => item.keywords.includes(normalizeKeyword(entry.trigger)));
        const automationName = automation?.name || (entry.trigger ? `Auto DM for "${entry.trigger}"` : "Unknown automation");
        const user = safeText(entry.user, "Unknown user");
        const keyword = normalizeKeyword(entry.keyword || entry.trigger || "link");
        if (entry.status === "sent") {
            rows.push({
                id: `${entry.id}-dm`,
                type: "DM sent",
                user,
                automation: automationName,
                keyword,
                status: "Delivered",
                timestamp: safeText(entry.time, "Unknown date"),
            });
        } else if (["lead_captured", "email_captured", "captured"].includes(entry.status)) {
            rows.push({
                id: `${entry.id}-lead`,
                type: "Lead captured",
                user,
                automation: automationName,
                keyword,
                status: "Captured",
                timestamp: safeText(entry.time, "Unknown date"),
            });
        } else {
            rows.push({
                id: `${entry.id}-failed`,
                type: "Failed DM",
                user,
                automation: automationName,
                keyword,
                status: "Failed",
                timestamp: safeText(entry.time, "Unknown date"),
            });
        }
    });
    return rows;
}

function buildAudienceRows(activity: LogEntry[], automations: AnalyticsAutomationRow[]): AudienceUserRow[] {
    if (!activity.length) return [];
    const map = new Map<string, AudienceUserRow>();
    activity.forEach((entry, index) => {
        const username = safeText(entry.user, "Unknown user");
        const existing = map.get(username);
        const keyword = normalizeKeyword(entry.keyword || "link");
        const automation = automations.find((row) => row.keywords.includes(normalizeKeyword(entry.trigger)))?.name || (entry.trigger ? `Auto DM for "${entry.trigger}"` : "Unknown automation");
        const name = username.replace("@", "").replace(/[._]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
        const isLead = ["lead_captured", "email_captured", "captured"].includes(entry.status);
        const isClick = ["link_clicked", "clicked"].includes(entry.status);
        if (existing) {
            existing.comments += 1;
            existing.leads += isLead ? 1 : 0;
            existing.clicked = existing.clicked || isClick;
        } else {
            map.set(username, {
                id: `${username}-${index}`,
                username,
                name,
                comments: 1,
                lastComment: safeText(entry.time, "Unknown date"),
                topKeyword: keyword,
                sourceAutomation: automation,
                leads: isLead ? 1 : 0,
                clicked: isClick,
            });
        }
    });
    return [...map.values()].sort((a, b) => b.comments - a.comments);
}

function safeNumber(value: number | string | undefined | null) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

function usagePercent(value: number, limit: number) {
    const safeLimit = safeNumber(limit);
    if (!safeLimit) return 0;
    return Math.min(100, Math.max(0, (safeNumber(value) / safeLimit) * 100));
}

function formatUsage(value: number, limit: number) {
    const safeLimit = safeNumber(limit);
    return `${formatMetric(safeNumber(value))} / ${safeLimit >= 999999 ? "Unlimited" : formatMetric(safeLimit)}`;
}

function formatPercent(value: number | null | undefined) {
    return typeof value === "number" && Number.isFinite(value) ? `${value}%` : "—";
}

function formatMetric(value: number) {
    const safe = safeNumber(value);
    if (safe >= 1000000) return `${(safe / 1000000).toFixed(safe >= 10000000 ? 0 : 1)}M`;
    if (safe >= 10000) return `${(safe / 1000).toFixed(safe >= 100000 ? 0 : 1)}K`;
    return safe.toLocaleString();
}

function buildAutomationPerformanceCsv(rows: AnalyticsAutomationRow[]) {
    const headers = ["Automation name", "Trigger", "Keywords", "DMs sent", "Status"];
    const body = rows.map((row) => [
        row.name,
        row.trigger,
        row.keywords.map((keyword) => `+${keyword}`).join(" "),
        String(row.dms),
        row.status,
    ].map(csvEscape).join(","));
    return [headers.join(","), ...body].join("\n");
}

function buildActivityCsv(rows: AnalyticsActivityEvent[]) {
    const headers = ["Event type", "User", "Automation", "Keyword", "Status", "Error reason", "Timestamp"];
    const body = rows.map((row) => [
        row.type,
        row.user,
        row.automation,
        row.keyword,
        row.status,
        row.errorReason || "",
        row.timestamp,
    ].map(csvEscape).join(","));
    return [headers.join(","), ...body].join("\n");
}

function downloadCsv(fileName: string, csv: string) {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
}

type ReferralDashboardTab = "Overview" | "Referred Users" | "Commissions" | "Payouts" | "FAQ";
type ReferralUserStatus = "Joined" | "Trial Started" | "Trial Active" | "Trial Ended" | "Converted" | "Paying" | "Churned" | "Refunded";
type CommissionStatus = "Pending" | "Verified" | "Withdrawable" | "Requested" | "Paid" | "Reversed" | "Waiting for payment";
type ReferralCurrency = "INR" | "USD";
type PayoutStatus = "Requested" | "Processing" | "Paid" | "Failed" | "Rejected";

type ReferralSummaryResponse = {
    code: string;
    totals: Record<ReferralCurrency, { pending: number; withdrawable: number; requested: number; paid: number; reversed: number }>;
    referredUsers: Array<{ id: string; name: string; email: string; signupDate: string | null; firstPaymentDate: string | null; plan: "Free" | "Pro"; totalRevenue: number; commission: number; currency: ReferralCurrency; status: "Joined" | "Paying" | "Churned" | "Refunded" }>;
    commissions: Array<{ id: string; date: string | null; referredUser: string; paymentAmount: number; currency: ReferralCurrency; commissionRate: number; commissionAmount: number; status: CommissionStatus; availableOn: string | null; paymentId: string }>;
    payouts: Array<{ id: string; requestedDate: string | null; amount: number; currency: ReferralCurrency; payoutMethod: string; status: PayoutStatus; processedDate: string | null; referenceId: string }>;
    payoutMethod: PayoutMethodRecord | null;
};
type PayoutMethodType = "UPI" | "Bank Transfer";

type ReferredUserRecord = {
    id: number;
    name: string;
    email: string;
    signupDate: string;
    trialStatus: "Not Started" | "Trial Started" | "Trial Active" | "Trial Ended";
    subscriptionStatus: "Free" | "Converted" | "Paying" | "Churned" | "Refunded";
    plan: "Free" | "Trial" | "Starter" | "Pro";
    firstPaymentDate: string;
    totalRevenue: number;
    commission: number;
    commissionStatus: CommissionStatus;
    lastActivity: string;
    status: ReferralUserStatus;
    currency?: ReferralCurrency;
};

type CommissionRecord = {
    id: string;
    date: string;
    referredUser: string;
    subscriptionPlan: string;
    paymentAmount: number;
    commissionRate: number;
    commissionAmount: number;
    status: CommissionStatus;
    availableOn: string;
    paymentId: string;
    currency?: ReferralCurrency;
};

type PayoutRecord = {
    id: string;
    requestedDate: string;
    amount: number;
    payoutMethod: string;
    status: PayoutStatus;
    processedDate: string;
    referenceId: string;
    currency?: ReferralCurrency;
};

type PayoutMethodRecord = {
    type: PayoutMethodType;
    holderName: string;
    upiId?: string;
    bankName?: string;
    accountLast4?: string;
    ifsc?: string;
    status: "Pending verification" | "Verified";
};

type PayoutDraft = {
    type: PayoutMethodType;
    holderName: string;
    upiId: string;
    bankName: string;
    accountNumber: string;
    confirmAccountNumber: string;
    ifsc: string;
};

const referralTabs: ReferralDashboardTab[] = ["Overview", "Referred Users", "Commissions", "Payouts", "FAQ"];
const referralFilters = ["All", "Joined", "Trial Active", "Converted", "Paying", "Churned", "Refunded"];
const minimumPayoutByCurrency: Record<ReferralCurrency, number> = { INR: 500, USD: 10 };

function referralDate(value: string | null | undefined) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function ReferralPage({ preview = false }: { preview?: boolean }) {
    const { session } = useAuth();
    const [summary, setSummary] = useState<ReferralSummaryResponse | null>(null);
    const [summaryError, setSummaryError] = useState("");
    const [savingMethod, setSavingMethod] = useState(false);
    const [requestingPayout, setRequestingPayout] = useState(false);
    const accessToken = session?.access_token;

    const referralApi = useCallback(async (action: string, init: RequestInit = {}) => {
        const res = await fetch(apiUrl(`/api/me?action=${action}`), {
            ...init,
            headers: { "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Something went wrong. Please try again.");
        return data;
    }, [accessToken]);

    const loadSummary = useCallback(async () => {
        if (preview || !accessToken) return;
        try {
            setSummary(await referralApi("referral"));
            setSummaryError("");
        } catch (error) {
            setSummaryError(error instanceof Error ? error.message : "Unable to load referral data.");
        }
    }, [preview, accessToken, referralApi]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    const referralCode = preview ? "PRINCE4686" : summary?.code || "";
    const referralLink = referralCode ? `https://dmgennie.in/?ref=${referralCode}` : "Loading your referral link...";
    const [activeTab, setActiveTab] = useState<ReferralDashboardTab>("Overview");
    const [publicPreviewOpen, setPublicPreviewOpen] = useState(false);
    const [payoutMethodOpen, setPayoutMethodOpen] = useState(false);
    const [payoutRequestOpen, setPayoutRequestOpen] = useState(false);
    const [faqOpen, setFaqOpen] = useState(0);
    const [userFilter, setUserFilter] = useState("All");
    const [userSearch, setUserSearch] = useState("");
    const [localPayoutMethod, setPayoutMethod] = useState<PayoutMethodRecord | null>(null);
    const payoutMethod = preview ? localPayoutMethod : (localPayoutMethod || summary?.payoutMethod || null);
    const [payoutDraft, setPayoutDraft] = useState<PayoutDraft>({
        type: "UPI",
        holderName: "",
        upiId: "",
        bankName: "",
        accountNumber: "",
        confirmAccountNumber: "",
        ifsc: "",
    });
    const [payoutErrors, setPayoutErrors] = useState<Record<string, string>>({});

    const referredUsers: ReferredUserRecord[] = preview ? [
        {
            id: 1,
            name: "Prince Saini",
            email: "prince@example.com",
            signupDate: "May 12, 2026",
            trialStatus: "Trial Active",
            subscriptionStatus: "Free",
            plan: "Trial",
            firstPaymentDate: "Waiting",
            totalRevenue: 0,
            commission: 0,
            commissionStatus: "Waiting for payment",
            lastActivity: "Trial started today",
            status: "Trial Active",
        },
        {
            id: 2,
            name: "Creator Lab",
            email: "hello@creatorlab.in",
            signupDate: "May 4, 2026",
            trialStatus: "Trial Ended",
            subscriptionStatus: "Converted",
            plan: "Pro",
            firstPaymentDate: "May 18, 2026",
            totalRevenue: 2000,
            commission: 500,
            commissionStatus: "Pending",
            lastActivity: "First payment received",
            status: "Converted",
        },
        {
            id: 3,
            name: "Dream AI Studio",
            email: "growth@dreamai.co",
            signupDate: "Apr 21, 2026",
            trialStatus: "Trial Ended",
            subscriptionStatus: "Paying",
            plan: "Pro",
            firstPaymentDate: "May 1, 2026",
            totalRevenue: 3500,
            commission: 875,
            commissionStatus: "Withdrawable",
            lastActivity: "Renewal paid 2 days ago",
            status: "Paying",
        },
    ] : (summary?.referredUsers || []).map((user, index) => {
        const subscriptionStatus: ReferredUserRecord["subscriptionStatus"] = user.status === "Joined" ? "Free" : user.status;
        return {
            id: index + 1,
            name: user.name,
            email: user.email,
            signupDate: referralDate(user.signupDate),
            trialStatus: "Not Started" as const,
            subscriptionStatus,
            plan: user.plan,
            firstPaymentDate: user.firstPaymentDate ? referralDate(user.firstPaymentDate) : "Waiting",
            totalRevenue: user.totalRevenue,
            commission: user.commission,
            commissionStatus: (user.commission > 0 ? "Verified" : "Waiting for payment") as CommissionStatus,
            lastActivity: user.firstPaymentDate ? "Paid subscription" : "Signed up",
            status: user.status as ReferralUserStatus,
            currency: user.currency,
        };
    });

    // Commissions are created server-side from verified gateway payments (one per payment id),
    // reversed on refund, and become withdrawable after the holding period.
    const commissions: CommissionRecord[] = preview ? [
        { id: "com_001", date: "May 18, 2026", referredUser: "Creator Lab", subscriptionPlan: "Pro", paymentAmount: 2000, commissionRate: 25, commissionAmount: 500, status: "Pending", availableOn: "May 25, 2026", paymentId: "pay_9F42A" },
        { id: "com_002", date: "May 1, 2026", referredUser: "Dream AI Studio", subscriptionPlan: "Pro", paymentAmount: 3500, commissionRate: 25, commissionAmount: 875, status: "Withdrawable", availableOn: "May 8, 2026", paymentId: "pay_7B19D" },
        { id: "com_003", date: "Apr 12, 2026", referredUser: "Nano Coach", subscriptionPlan: "Starter", paymentAmount: 1200, commissionRate: 25, commissionAmount: 300, status: "Paid", availableOn: "Apr 19, 2026", paymentId: "pay_4A81C" },
    ] : (summary?.commissions || []).map((row) => ({
        id: row.id,
        date: referralDate(row.date),
        referredUser: row.referredUser,
        subscriptionPlan: "Pro",
        paymentAmount: row.paymentAmount,
        commissionRate: row.commissionRate,
        commissionAmount: row.commissionAmount,
        status: row.status,
        availableOn: referralDate(row.availableOn),
        paymentId: row.paymentId,
        currency: row.currency,
    }));

    const payouts: PayoutRecord[] = preview ? [
        { id: "po_001", requestedDate: "Apr 22, 2026", amount: 300, payoutMethod: "UPI ••••@upi", status: "Paid", processedDate: "Apr 24, 2026", referenceId: "UTR-48291" },
    ] : (summary?.payouts || []).map((row) => ({
        id: row.id,
        requestedDate: referralDate(row.requestedDate),
        amount: row.amount,
        payoutMethod: row.payoutMethod,
        status: row.status,
        processedDate: row.processedDate ? referralDate(row.processedDate) : "—",
        referenceId: row.referenceId || "—",
        currency: row.currency,
    }));

    const inrTotals = summary?.totals?.INR;
    const usdTotals = summary?.totals?.USD;
    const withUsd = (inr: number, usd = 0) => usd > 0 ? `${formatCurrency(inr)} + ${formatCurrency(usd, "USD")}` : formatCurrency(inr);
    const pendingCommission = preview ? sumCommission(commissions, "Pending") : inrTotals?.pending || 0;
    const verifiedCommission = preview ? sumCommission(commissions, "Verified") + sumCommission(commissions, "Withdrawable") : (inrTotals?.withdrawable || 0) + (inrTotals?.requested || 0);
    const paidOutCommission = preview ? sumCommission(commissions, "Paid") + payouts.filter((row) => row.status === "Paid").reduce((sum, row) => sum + row.amount, 0) : inrTotals?.paid || 0;
    // Payouts go out in one currency at a time: INR first, USD when only USD clears the minimum.
    const payoutCurrency: ReferralCurrency = !preview && (inrTotals?.withdrawable || 0) < minimumPayoutByCurrency.INR && (usdTotals?.withdrawable || 0) >= minimumPayoutByCurrency.USD ? "USD" : "INR";
    const withdrawableBalance = preview ? sumCommission(commissions, "Withdrawable") : (payoutCurrency === "USD" ? usdTotals?.withdrawable : inrTotals?.withdrawable) || 0;
    const hasOpenPayout = payouts.some((row) => row.status === "Requested");
    const payingReferrals = referredUsers.filter((user) => user.subscriptionStatus === "Paying" || user.subscriptionStatus === "Converted").length;

    const filteredUsers = referredUsers.filter((user) => {
        const matchesSearch = [user.name, user.email, user.plan, user.status].join(" ").toLowerCase().includes(userSearch.toLowerCase());
        const matchesFilter = userFilter === "All" || user.status === userFilter || user.subscriptionStatus === userFilter || user.trialStatus === userFilter;
        return matchesSearch && matchesFilter;
    });

    const showToast = notify;


    const copyText = async (value: string, message: string) => {
        try {
            await navigator.clipboard.writeText(value);
            showToast(message);
        } catch {
            showToast("Something went wrong. Please try again.");
        }
    };

    const exportReferredUsers = () => {
        if (!filteredUsers.length) {
            showToast("No referral data available to export.");
            return;
        }
        const headers = ["Name", "Email", "Signup Date", "Trial Status", "Subscription Status", "Plan", "First Payment Date", "Total Revenue", "Your Commission", "Commission Status", "Last Activity"];
        const body = filteredUsers.map((user) => [
            user.name,
            user.email,
            user.signupDate,
            user.trialStatus,
            user.subscriptionStatus,
            user.plan,
            user.firstPaymentDate,
            formatCurrency(user.totalRevenue),
            formatCurrency(user.commission),
            user.commissionStatus,
            user.lastActivity,
        ].map(csvEscape).join(","));
        downloadCsv("dmgennie-referred-users.csv", [headers.join(","), ...body].join("\n"));
        showToast("Referral report exported.");
    };

    const exportCommissions = () => {
        if (!commissions.length) {
            showToast("No referral data available to export.");
            return;
        }
        const headers = ["Date", "Referred User", "Subscription Plan", "Payment Amount", "Commission Rate", "Commission Amount", "Status", "Available On", "Payment ID"];
        const body = commissions.map((row) => [
            row.date,
            row.referredUser,
            row.subscriptionPlan,
            formatCurrency(row.paymentAmount),
            `${row.commissionRate}%`,
            formatCurrency(row.commissionAmount),
            row.status,
            row.availableOn,
            row.paymentId,
        ].map(csvEscape).join(","));
        downloadCsv("dmgennie-commission-history.csv", [headers.join(","), ...body].join("\n"));
        showToast("Referral report exported.");
    };

    const exportPayouts = () => {
        if (!payouts.length) {
            showToast("No referral data available to export.");
            return;
        }
        const headers = ["Requested Date", "Amount", "Payout Method", "Status", "Processed Date", "Reference ID"];
        const body = payouts.map((row) => [
            row.requestedDate,
            formatCurrency(row.amount),
            row.payoutMethod,
            row.status,
            row.processedDate,
            row.referenceId,
        ].map(csvEscape).join(","));
        downloadCsv("dmgennie-payout-history.csv", [headers.join(","), ...body].join("\n"));
        showToast("Referral report exported.");
    };

    const shareOn = (channel: "whatsapp" | "x" | "linkedin" | "email") => {
        const text = `Try DM-GENIE for Instagram DM automation. Use my referral link: ${referralLink}`;
        const encodedText = encodeURIComponent(text);
        const encodedUrl = encodeURIComponent(referralLink);

        if (channel === "whatsapp") window.open(`https://wa.me/?text=${encodedText}`, "_blank", "noopener,noreferrer");
        if (channel === "x") window.open(`https://twitter.com/intent/tweet?text=${encodedText}`, "_blank", "noopener,noreferrer");
        if (channel === "linkedin") window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`, "_blank", "noopener,noreferrer");
        if (channel === "email") {
            window.location.href = `mailto:?subject=${encodeURIComponent("Try DM-GENIE")}&body=${encodedText}`;
            showToast("Invite email opened");
        }
    };

    const downloadQr = async () => {
        try {
            // Loaded on demand so the QR encoder only ships to users who use it.
            const QRCode = await import("qrcode");
            const svg = await QRCode.toString(referralLink, { type: "svg", margin: 2, width: 512, color: { dark: "#0F172A", light: "#FFFFFF" } });
            const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = `dmgennie-referral-${referralCode}.svg`;
            link.click();
            URL.revokeObjectURL(url);
            showToast("QR code downloaded");
        } catch {
            showToast("Unable to create QR code. Please try again.");
        }
    };

    const validatePayout = () => {
        const errors: Record<string, string> = {};
        if (!payoutDraft.holderName.trim()) errors.holderName = "Account holder name is required.";
        if (payoutDraft.type === "UPI") {
            if (!/^[\w.-]+@[\w.-]+$/.test(payoutDraft.upiId.trim())) errors.upiId = "Enter a valid UPI ID.";
        } else {
            if (!payoutDraft.bankName.trim()) errors.bankName = "Bank name is required.";
            if (!/^\d{6,18}$/.test(payoutDraft.accountNumber.trim())) errors.accountNumber = "Enter a valid account number.";
            if (payoutDraft.accountNumber !== payoutDraft.confirmAccountNumber) errors.confirmAccountNumber = "Account numbers must match.";
            if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(payoutDraft.ifsc.trim().toUpperCase())) errors.ifsc = "Enter a valid IFSC code.";
        }
        setPayoutErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const savePayoutMethod = async () => {
        if (!validatePayout()) return;
        if (preview) {
            setPayoutMethod({
                type: payoutDraft.type,
                holderName: payoutDraft.holderName.trim(),
                upiId: payoutDraft.type === "UPI" ? payoutDraft.upiId.trim() : undefined,
                bankName: payoutDraft.type === "Bank Transfer" ? payoutDraft.bankName.trim() : undefined,
                accountLast4: payoutDraft.type === "Bank Transfer" ? payoutDraft.accountNumber.slice(-4) : undefined,
                ifsc: payoutDraft.type === "Bank Transfer" ? payoutDraft.ifsc.trim().toUpperCase() : undefined,
                status: "Pending verification",
            });
            setPayoutMethodOpen(false);
            showToast("Payout method saved");
            return;
        }
        setSavingMethod(true);
        try {
            // Full account numbers go only to the backend; the response is already masked.
            const data = await referralApi("referral-payout-method", {
                method: "PUT",
                body: JSON.stringify({
                    type: payoutDraft.type,
                    holderName: payoutDraft.holderName,
                    upiId: payoutDraft.upiId,
                    bankName: payoutDraft.bankName,
                    accountNumber: payoutDraft.accountNumber,
                    ifsc: payoutDraft.ifsc,
                }),
            });
            setPayoutMethod(data.method);
            setPayoutDraft((draft) => ({ ...draft, accountNumber: "", confirmAccountNumber: "" }));
            setPayoutMethodOpen(false);
            showToast("Payout method saved");
        } catch (error) {
            showToast(error instanceof Error ? error.message : "Unable to save payout method.");
        } finally {
            setSavingMethod(false);
        }
    };

    const requestPayout = async () => {
        if (withdrawableBalance < minimumPayoutByCurrency[payoutCurrency]) {
            showToast(`Minimum ${formatCurrency(minimumPayoutByCurrency[payoutCurrency], payoutCurrency)} required`);
            return;
        }
        if (!payoutMethod) {
            showToast("No payout method added");
            return;
        }
        if (preview) {
            setPayoutRequestOpen(false);
            showToast("Payout request submitted");
            return;
        }
        setRequestingPayout(true);
        try {
            await referralApi("referral-payout", { method: "POST", body: JSON.stringify({ currency: payoutCurrency }) });
            setPayoutRequestOpen(false);
            showToast("Payout request submitted");
            await loadSummary();
        } catch (error) {
            showToast(error instanceof Error ? error.message : "Unable to request payout.");
        } finally {
            setRequestingPayout(false);
        }
    };

    const canRequestPayout = withdrawableBalance >= minimumPayoutByCurrency[payoutCurrency] && Boolean(payoutMethod) && !hasOpenPayout;

    return (
        <PageShell
            title="Refer & Earn"
            subtitle="Earn 25% commission when your referrals upgrade to a paid DM-GENIE plan."
            tourKey="referral"
            action={
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-9 items-center rounded-full border border-emerald-100 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700">25% recurring commission</span>
                    <SecondaryButton onClick={() => setPublicPreviewOpen(true)}><ExternalLink className="h-4 w-4" /> View public page</SecondaryButton>
                </div>
            }
        >
            <div className="space-y-4">
                {summaryError && (
                    <div className="flex items-center justify-between gap-3 rounded-card border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                        <span>{summaryError}</span>
                        <SecondaryButton onClick={loadSummary}>Retry</SecondaryButton>
                    </div>
                )}
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
                    <ReferralHeroCard
                        referralCode={referralCode}
                        referralLink={referralLink}
                        onCopyLink={() => referralCode ? copyText(referralLink, "Referral link copied") : showToast("Your referral link is still loading")}
                        onCopyCode={() => referralCode ? copyText(referralCode, "Referral code copied") : showToast("Your referral code is still loading")}
                        onShare={(channel) => referralCode ? shareOn(channel) : showToast("Your referral link is still loading")}
                        onDownloadQr={() => referralCode ? downloadQr() : showToast("Your referral code is still loading")}
                    />
                    <HowReferralWorks />
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                    <ReferralMetricCard icon={<ClockIcon />} label="Pending" value={withUsd(pendingCommission, usdTotals?.pending)} helper="Commission under review" tone="gold" />
                    <ReferralMetricCard icon={<CheckCircle2 className="h-4 w-4" />} label="Verified" value={withUsd(verifiedCommission, (usdTotals?.withdrawable || 0) + (usdTotals?.requested || 0))} helper="Approved commission" tone="green" />
                    <ReferralMetricCard icon={<CreditCard className="h-4 w-4" />} label="Withdrawable" value={withUsd(inrTotals?.withdrawable ?? withdrawableBalance, usdTotals?.withdrawable)} helper="Available for payout" tone="green" />
                    <ReferralMetricCard icon={<Download className="h-4 w-4" />} label="Paid Out" value={withUsd(paidOutCommission, usdTotals?.paid)} helper="Total paid to you" tone="gray" />
                    <ReferralMetricCard icon={<Users className="h-4 w-4" />} label="Total Referrals" value={formatMetric(referredUsers.length)} helper="Joined via your link" tone="purple" />
                    <ReferralMetricCard icon={<UserPlus className="h-4 w-4" />} label="Paying Referrals" value={formatMetric(payingReferrals)} helper="Converted accounts" tone="purple" />
                </div>

                <div className="flex gap-2 overflow-x-auto rounded-card border border-slate-200 bg-white p-2 shadow-raised">
                    {referralTabs.map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setActiveTab(tab)}
                            className={cx(
                                "whitespace-nowrap rounded-control px-4 py-2 text-sm font-semibold transition",
                                activeTab === tab ? "premium-button text-white" : "text-slate-500 hover:bg-slate-50 hover:text-slate-950"
                            )}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                {activeTab === "Overview" && (
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(340px,0.75fr)]">
                        <PayoutMethodPanel method={payoutMethod} onAdd={() => setPayoutMethodOpen(true)} />
                        <RequestPayoutPanel
                            withdrawableBalance={withdrawableBalance}
                            payoutMethod={payoutMethod}
                            canRequest={canRequestPayout}
                            currency={payoutCurrency}
                            onRequest={() => canRequestPayout ? setPayoutRequestOpen(true) : showToast(hasOpenPayout ? "A payout request is already being processed" : withdrawableBalance < minimumPayoutByCurrency[payoutCurrency] ? `Minimum ${formatCurrency(minimumPayoutByCurrency[payoutCurrency], payoutCurrency)} required` : "No payout method added")}
                        />
                    </div>
                )}

                {activeTab === "Referred Users" && (
                    <Panel
                        title="Referred users"
                        action={<PrimaryButton compact onClick={exportReferredUsers}><Download className="h-4 w-4" /> Export CSV</PrimaryButton>}
                    >
                        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <SearchBox value={userSearch} onChange={setUserSearch} placeholder="Search referred users..." />
                            <div className="flex flex-wrap gap-2">
                                {referralFilters.map((filter) => (
                                    <button
                                        key={filter}
                                        type="button"
                                        onClick={() => setUserFilter(filter)}
                                        className={cx("rounded-full px-3 py-2 text-xs font-semibold transition", userFilter === filter ? "bg-brand text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200")}
                                    >
                                        {filter}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <ReferredUsersTable users={filteredUsers} onCopyLink={() => copyText(referralLink, "Referral link copied")} />
                    </Panel>
                )}

                {activeTab === "Commissions" && (
                    <Panel
                        title="Commission history"
                        action={<PrimaryButton compact onClick={exportCommissions}><Download className="h-4 w-4" /> Export CSV</PrimaryButton>}
                    >
                        <CommissionHistoryTable commissions={commissions} />
                    </Panel>
                )}

                {activeTab === "Payouts" && (
                    <Panel
                        title="Payout history"
                        action={<PrimaryButton compact onClick={exportPayouts}><Download className="h-4 w-4" /> Export CSV</PrimaryButton>}
                    >
                        <PayoutHistoryTable payouts={payouts} />
                    </Panel>
                )}

                {activeTab === "FAQ" && <ReferralFaq openIndex={faqOpen} onOpen={setFaqOpen} />}
            </div>


            {publicPreviewOpen && (
                <ModalShell onClose={() => setPublicPreviewOpen(false)}>
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="text-2xl font-semibold text-slate-950">Referral page preview</h3>
                            <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">This is how your referral invite looks. Anyone who opens your link and signs up within 7 days is credited to you.</p>
                        </div>
                        <IconButton title="Close" onClick={() => setPublicPreviewOpen(false)}><X className="h-5 w-5" /></IconButton>
                    </div>
                    <div className="mt-5 rounded-card border border-slate-200 bg-brand-soft p-5">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">DM-GENIE referral</p>
                        <h4 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Automate Instagram DMs from comments</h4>
                        <p className="mt-3 max-w-xl text-sm font-semibold leading-6 text-slate-600">You were invited with referral code <span className="font-semibold text-slate-950">{referralCode}</span>. Start free, then upgrade when you are ready.</p>
                        <div className="mt-4 rounded-card bg-white p-3 text-sm font-semibold text-slate-700">{referralLink}</div>
                    </div>
                </ModalShell>
            )}

            {payoutMethodOpen && (
                <ModalShell onClose={() => setPayoutMethodOpen(false)}>
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="text-2xl font-semibold text-slate-950">Add payout method</h3>
                            <p className="mt-2 text-sm font-semibold text-slate-500">Add UPI or bank details to withdraw verified earnings.</p>
                        </div>
                        <IconButton title="Close" onClick={() => setPayoutMethodOpen(false)}><X className="h-5 w-5" /></IconButton>
                    </div>
                    <div className="mt-5 grid gap-2 rounded-card bg-slate-50 p-1 sm:grid-cols-2">
                        {(["UPI", "Bank Transfer"] as PayoutMethodType[]).map((type) => (
                            <button
                                key={type}
                                type="button"
                                onClick={() => setPayoutDraft((draft) => ({ ...draft, type }))}
                                className={cx("rounded-control px-4 py-2.5 text-sm font-semibold transition", payoutDraft.type === type ? "bg-white text-slate-950 shadow-rest" : "text-slate-500 hover:text-slate-950")}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                    <div className="mt-5 grid gap-4">
                        <ReferralInput label="Account holder name" value={payoutDraft.holderName} error={payoutErrors.holderName} onChange={(value) => setPayoutDraft((draft) => ({ ...draft, holderName: value }))} />
                        {payoutDraft.type === "UPI" ? (
                            <ReferralInput label="UPI ID" value={payoutDraft.upiId} error={payoutErrors.upiId} onChange={(value) => setPayoutDraft((draft) => ({ ...draft, upiId: value }))} placeholder="name@upi" />
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <ReferralInput label="Bank name" value={payoutDraft.bankName} error={payoutErrors.bankName} onChange={(value) => setPayoutDraft((draft) => ({ ...draft, bankName: value }))} />
                                <ReferralInput label="IFSC code" value={payoutDraft.ifsc} error={payoutErrors.ifsc} onChange={(value) => setPayoutDraft((draft) => ({ ...draft, ifsc: value.toUpperCase() }))} />
                                <ReferralInput label="Account number" value={payoutDraft.accountNumber} error={payoutErrors.accountNumber} onChange={(value) => setPayoutDraft((draft) => ({ ...draft, accountNumber: value }))} />
                                <ReferralInput label="Confirm account number" value={payoutDraft.confirmAccountNumber} error={payoutErrors.confirmAccountNumber} onChange={(value) => setPayoutDraft((draft) => ({ ...draft, confirmAccountNumber: value }))} />
                            </div>
                        )}
                    </div>
                    <div className="mt-5 rounded-card border border-amber-100 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-800">
                        Payout details are stored securely and verified by our team before the first payout. Bank account numbers are masked after saving.
                    </div>
                    <div className="mt-5 flex justify-end gap-2">
                        <SecondaryButton onClick={() => setPayoutMethodOpen(false)}>Cancel</SecondaryButton>
                        <PrimaryButton onClick={savePayoutMethod} disabled={savingMethod}>{savingMethod ? "Saving..." : "Save payout method"}</PrimaryButton>
                    </div>
                </ModalShell>
            )}

            {payoutRequestOpen && (
                <ModalShell onClose={() => setPayoutRequestOpen(false)}>
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h3 className="text-2xl font-semibold text-slate-950">Request payout</h3>
                            <p className="mt-2 text-sm font-semibold text-slate-500">Confirm your withdrawal request. Manual UPI / bank transfer is processed within 5 business days.</p>
                        </div>
                        <IconButton title="Close" onClick={() => setPayoutRequestOpen(false)}><X className="h-5 w-5" /></IconButton>
                    </div>
                    <div className="mt-5 grid gap-3">
                        <ReferralReviewRow label="Available amount" value={formatCurrency(withdrawableBalance, payoutCurrency)} />
                        <ReferralReviewRow label="Requested amount" value={formatCurrency(withdrawableBalance, payoutCurrency)} />
                        <ReferralReviewRow label="Payout method" value={formatPayoutMethod(payoutMethod)} />
                        <ReferralReviewRow label="Processing time" value="Within 5 business days" />
                    </div>
                    <div className="mt-5 flex justify-end gap-2">
                        <SecondaryButton onClick={() => setPayoutRequestOpen(false)}>Cancel</SecondaryButton>
                        <PrimaryButton onClick={requestPayout} disabled={requestingPayout}>{requestingPayout ? "Submitting..." : "Request payout"}</PrimaryButton>
                    </div>
                </ModalShell>
            )}
        </PageShell>
    );
}

function ReferralHeroCard({
    referralCode,
    referralLink,
    onCopyLink,
    onCopyCode,
    onShare,
    onDownloadQr,
}: {
    referralCode: string;
    referralLink: string;
    onCopyLink: () => void;
    onCopyCode: () => void;
    onShare: (channel: "whatsapp" | "x" | "linkedin" | "email") => void;
    onDownloadQr: () => void;
}) {
    const { session } = useAuth();
    return (
        <section className="overflow-hidden rounded-card border border-white bg-white shadow-raised">
            <div className="bg-brand p-5 text-white sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">Partner program</span>
                        <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Share DM-GENIE. Earn 25%.</h2>
                        <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-white/70">Invite creators to DM-GENIE and earn 25% commission when they upgrade after their trial.</p>
                    </div>
                    <div className="rounded-card border border-white/15 bg-white/10 p-4 backdrop-blur">
                        <div className="flex items-center gap-3">
                            <FallbackAvatar value="@dmgennie.in" />
                            <div>
                                <p className="text-sm font-semibold">{session?.user?.user_metadata?.full_name || session?.user?.email?.split('@')[0] || 'Creator'}</p>
                                <p className="text-xs font-semibold text-white/60">Code: {referralCode}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="p-5 sm:p-6">
                <Label>Referral link</Label>
                <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
                    <div className="min-w-0 rounded-card border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">{referralLink}</div>
                    <PrimaryButton onClick={onCopyLink}><Copy className="h-4 w-4" /> Copy Link</PrimaryButton>
                    <SecondaryButton onClick={onCopyCode}><Hash className="h-4 w-4" /> Copy Code</SecondaryButton>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    <ReferralShareButton onClick={() => onShare("whatsapp")} icon={<MessageCircle className="h-4 w-4" />} label="WhatsApp" />
                    <ReferralShareButton onClick={() => onShare("x")} icon={<ExternalLink className="h-4 w-4" />} label="X / Twitter" />
                    <ReferralShareButton onClick={() => onShare("linkedin")} icon={<ExternalLink className="h-4 w-4" />} label="LinkedIn" />
                    <ReferralShareButton onClick={() => onShare("email")} icon={<Mail className="h-4 w-4" />} label="Email" />
                    <ReferralShareButton onClick={onDownloadQr} icon={<Download className="h-4 w-4" />} label="QR Code" />
                </div>
            </div>
        </section>
    );
}

function HowReferralWorks() {
    const steps = [
        ["Share your referral link", "Copy and share your DM-GENIE referral link with creators."],
        ["Creator joins DM-GENIE", "Anyone who signs up using your link becomes your referral."],
        ["They finish trial and upgrade", "When they buy a paid subscription after trial, you earn 25% commission."],
        ["You get paid", "Verified earnings become withdrawable after the holding period."],
    ];
    return (
        <Panel title="How it works">
            <div className="space-y-3">
                {steps.map(([title, copy], index) => (
                    <div key={title} className="flex gap-3 rounded-card border border-slate-100 bg-slate-50/70 p-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-brand shadow-rest">{index + 1}</span>
                        <div>
                            <h3 className="text-sm font-semibold text-slate-950">{title}</h3>
                            <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">{copy}</p>
                        </div>
                    </div>
                ))}
            </div>
        </Panel>
    );
}

function ReferralMetricCard({ icon, label, value, helper, tone }: { icon: ReactNode; label: string; value: string; helper: string; tone: "purple" | "gold" | "green" | "gray" }) {
    const tones = {
        purple: "bg-brand-soft text-brand",
        gold: "bg-brand-soft text-brand",
        green: "bg-emerald-50 text-emerald-700",
        gray: "bg-slate-100 text-slate-600",
    };
    return (
        <div className="rounded-card border border-white bg-white p-4 shadow-raised">
            <span className={cx("flex h-9 w-9 items-center justify-center rounded-control", tones[tone])}>{icon}</span>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-950">{value}</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">{helper}</p>
        </div>
    );
}

function PayoutMethodPanel({ method, onAdd }: { method: PayoutMethodRecord | null; onAdd: () => void }) {
    return (
        <Panel title="Payout Method" action={<SecondaryButton onClick={onAdd}>{method ? "Update method" : "Add Payout Method"}</SecondaryButton>}>
            {method ? (
                <div className="rounded-card border border-emerald-100 bg-emerald-50/50 p-4">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-sm font-semibold text-slate-950">{formatPayoutMethod(method)}</p>
                            <p className="mt-1 text-xs font-semibold text-slate-500">Holder: {method.holderName}</p>
                            {method.ifsc && <p className="mt-1 text-xs font-semibold text-slate-500">IFSC: {method.ifsc}</p>}
                        </div>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700">{method.status}</span>
                    </div>
                </div>
            ) : (
                <EmptyState
                    icon={<CreditCard className="h-6 w-6" />}
                    title="No payout method added yet."
                    copy="Add UPI or bank details to withdraw verified earnings."
                    action="Add Payout Method"
                    onAction={onAdd}
                />
            )}
        </Panel>
    );
}

function RequestPayoutPanel({
    withdrawableBalance,
    payoutMethod,
    canRequest,
    onRequest,
    currency = "INR",
}: {
    withdrawableBalance: number;
    payoutMethod: PayoutMethodRecord | null;
    canRequest: boolean;
    onRequest: () => void;
    currency?: ReferralCurrency;
}) {
    const minimum = formatCurrency(minimumPayoutByCurrency[currency], currency);
    const helper = withdrawableBalance < minimumPayoutByCurrency[currency] ? `Minimum ${minimum} required to request payout.` : !payoutMethod ? "Add payout method to request payout." : "Manual UPI / bank transfer within 5 business days.";
    return (
        <Panel title="Request Payout">
            <div className="rounded-card border border-slate-100 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">Withdrawable balance</p>
                <p className="mt-2 text-4xl font-semibold text-slate-950">{formatCurrency(withdrawableBalance, currency)}</p>
                <div className="mt-4 grid gap-2">
                    <ReferralReviewRow label="Minimum payout" value={minimum} />
                    <ReferralReviewRow label="Payout method" value={payoutMethod ? formatPayoutMethod(payoutMethod) : "Not added"} />
                    <ReferralReviewRow label="Estimated time" value="Within 5 business days" />
                </div>
                <button
                    type="button"
                    onClick={onRequest}
                    className={cx("mt-5 inline-flex w-full items-center justify-center gap-2 rounded-card px-4 py-3 text-sm font-semibold transition", canRequest ? "bg-brand text-white shadow-raised hover:bg-brand-hover" : "bg-slate-200 text-slate-500 hover:bg-slate-300")}
                >
                    <CreditCard className="h-4 w-4" />
                    Request Payout
                </button>
                <p className="mt-3 text-center text-xs font-semibold text-slate-500">{helper}</p>
            </div>
        </Panel>
    );
}

function ReferredUsersTable({ users, onCopyLink }: { users: ReferredUserRecord[]; onCopyLink: () => void }) {
    if (!users.length) {
        return <EmptyState icon={<Gift className="h-6 w-6" />} title="No referrals yet" copy="Share your referral link to start earning." action="Copy Referral Link" onAction={onCopyLink} />;
    }
    return (
        <>
            <div className="hidden overflow-x-auto rounded-card border border-slate-100 md:block">
                <table className="min-w-[1040px] w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                        <tr>
                            {["User", "Signup Date", "Trial Status", "Subscription", "Plan", "First Payment", "Revenue", "Commission", "Status", "Last Activity"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {users.map((user) => (
                            <tr key={user.id} className="transition hover:bg-slate-50/70">
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <FallbackAvatar value={user.name} />
                                        <div>
                                            <p className="font-semibold text-slate-950">{user.name}</p>
                                            <p className="text-xs font-semibold text-slate-500">{user.email}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-4 py-3 font-semibold text-slate-600">{user.signupDate}</td>
                                <td className="px-4 py-3"><ReferralStatusPill status={user.trialStatus} /></td>
                                <td className="px-4 py-3"><ReferralStatusPill status={user.subscriptionStatus} /></td>
                                <td className="px-4 py-3 font-semibold text-slate-700">{user.plan}</td>
                                <td className="px-4 py-3 font-semibold text-slate-600">{user.firstPaymentDate}</td>
                                <td className="px-4 py-3 font-semibold text-slate-950">{formatCurrency(user.totalRevenue, user.currency)}</td>
                                <td className="px-4 py-3 font-semibold text-slate-950">{formatCurrency(user.commission, user.currency)}</td>
                                <td className="px-4 py-3"><ReferralStatusPill status={user.commissionStatus} /></td>
                                <td className="px-4 py-3 font-semibold text-slate-500">{user.lastActivity}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="grid gap-3 md:hidden">
                {users.map((user) => (
                    <div key={user.id} className="rounded-card border border-slate-100 bg-slate-50/70 p-4">
                        <div className="flex items-center gap-3">
                            <FallbackAvatar value={user.name} />
                            <div>
                                <p className="font-semibold text-slate-950">{user.name}</p>
                                <p className="text-xs font-semibold text-slate-500">{user.email}</p>
                            </div>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold text-slate-500">
                            <span>Plan: <b className="text-slate-800">{user.plan}</b></span>
                            <span>Commission: <b className="text-slate-800">{formatCurrency(user.commission, user.currency)}</b></span>
                            <span>Trial: <b className="text-slate-800">{user.trialStatus}</b></span>
                            <span>Status: <b className="text-slate-800">{user.subscriptionStatus}</b></span>
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

function CommissionHistoryTable({ commissions }: { commissions: CommissionRecord[] }) {
    if (!commissions.length) {
        return <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No commission yet" copy="You will see commission here when your referrals upgrade after their trial." />;
    }
    return (
        <div className="overflow-x-auto rounded-card border border-slate-100">
            <table className="min-w-[900px] w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                    <tr>
                        {["Date", "Referred User", "Plan", "Payment Amount", "Rate", "Commission", "Status", "Available On", "Reference"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {commissions.map((row) => (
                        <tr key={row.id} className="transition hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.date}</td>
                            <td className="px-4 py-3 font-semibold text-slate-950">{row.referredUser}</td>
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.subscriptionPlan}</td>
                            <td className="px-4 py-3 font-semibold text-slate-950">{formatCurrency(row.paymentAmount, row.currency)}</td>
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.commissionRate}%</td>
                            <td className="px-4 py-3 font-semibold text-slate-950">{formatCurrency(row.commissionAmount, row.currency)}</td>
                            <td className="px-4 py-3"><ReferralStatusPill status={row.status} /></td>
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.availableOn}</td>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-500">{row.paymentId}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function PayoutHistoryTable({ payouts }: { payouts: PayoutRecord[] }) {
    if (!payouts.length) {
        return <EmptyState icon={<Download className="h-6 w-6" />} title="No payouts yet" copy="Your payout history will appear here after your first withdrawal." />;
    }
    return (
        <div className="overflow-x-auto rounded-card border border-slate-100">
            <table className="min-w-[760px] w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                    <tr>
                        {["Requested Date", "Amount", "Payout Method", "Status", "Processed Date", "Reference ID"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {payouts.map((row) => (
                        <tr key={row.id} className="transition hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.requestedDate}</td>
                            <td className="px-4 py-3 font-semibold text-slate-950">{formatCurrency(row.amount, row.currency)}</td>
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.payoutMethod}</td>
                            <td className="px-4 py-3"><ReferralStatusPill status={row.status} /></td>
                            <td className="px-4 py-3 font-semibold text-slate-600">{row.processedDate}</td>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-500">{row.referenceId}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function ReferralFaq({ openIndex, onOpen }: { openIndex: number; onOpen: (index: number) => void }) {
    const faqs = [
        ["How much can I earn?", "You earn 25% commission when your referred users upgrade to a paid DM-GENIE plan."],
        ["Do I earn during free trial?", "No. Commission is created only after your referral successfully pays for a subscription."],
        ["When does commission become available?", "Commission is marked pending for 7 days after each payment, then becomes withdrawable."],
        ["What is the minimum payout?", "The minimum payout amount is ₹500 (or $10 for USD earnings)."],
        ["Who counts as my referral?", "Anyone who opens your link and creates a new DM-GENIE account within 7 days. Existing accounts and your own account can't be referred."],
        ["How do I get paid?", "You can add a UPI or bank transfer payout method."],
        ["What happens if my referral cancels?", "If the subscription is refunded or canceled during the holding period, the commission may be reversed."],
        ["Is there a referral limit?", "No. You can refer unlimited users."],
        ["How do I track referrals?", "Your referred users, commissions, and payouts are visible on this dashboard."],
        ["Do I earn on renewals?", "Yes. You earn 25% on every successful subscription payment from your referred user."],
    ];
    return (
        <Panel title="Referral FAQ">
            <div className="space-y-2">
                {faqs.map(([question, answer], index) => (
                    <button
                        key={question}
                        type="button"
                        onClick={() => onOpen(openIndex === index ? -1 : index)}
                        className="w-full rounded-card border border-slate-100 bg-slate-50/60 p-4 text-left transition hover:bg-slate-50"
                    >
                        <div className="flex items-center justify-between gap-4">
                            <h3 className="text-sm font-semibold text-slate-950">{question}</h3>
                            <ChevronDown className={cx("h-4 w-4 text-slate-400 transition", openIndex === index && "rotate-180")} />
                        </div>
                        {openIndex === index && <p className="mt-3 text-sm font-semibold leading-6 text-slate-500">{answer}</p>}
                    </button>
                ))}
            </div>
        </Panel>
    );
}

function ReferralShareButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className="inline-flex items-center justify-center gap-2 rounded-control border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand">
            {icon}
            {label}
        </button>
    );
}

function ReferralInput({ label, value, onChange, error, placeholder }: { label: string; value: string; onChange: (value: string) => void; error?: string; placeholder?: string }) {
    return (
        <div>
            <Label>{label}</Label>
            <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={cx(inputCls, error && "border-rose-300 focus:border-rose-300 focus:ring-rose-500/10")} />
            {error && <p className="mt-1.5 text-xs font-bold text-rose-600">{error}</p>}
        </div>
    );
}

function ReferralReviewRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-4 rounded-control bg-white px-3 py-2.5 text-sm">
            <span className="font-bold text-slate-500">{label}</span>
            <span className="text-right font-semibold text-slate-950">{value}</span>
        </div>
    );
}

function ReferralStatusPill({ status }: { status: string }) {
    const normalized = status.toLowerCase();
    const tone = normalized.includes("paid") || normalized.includes("converted") || normalized.includes("verified") || normalized.includes("withdrawable") || normalized.includes("paying")
        ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
        : normalized.includes("pending") || normalized.includes("trial") || normalized.includes("requested") || normalized.includes("processing") || normalized.includes("waiting")
            ? "bg-amber-50 text-amber-700 ring-amber-100"
            : normalized.includes("refunded") || normalized.includes("reversed") || normalized.includes("failed") || normalized.includes("rejected") || normalized.includes("churned")
                ? "bg-rose-50 text-rose-700 ring-rose-100"
                : "bg-slate-100 text-slate-600 ring-slate-200";
    return <span className={cx("inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold ring-1", tone)}>{status}</span>;
}

function ClockIcon() {
    return <Activity className="h-4 w-4" />;
}

function sumCommission(rows: CommissionRecord[], status: CommissionStatus) {
    return rows.filter((row) => row.status === status).reduce((sum, row) => sum + safeNumber(row.commissionAmount), 0);
}

function formatCurrency(value: number, currency: ReferralCurrency = "INR") {
    const amount = safeNumber(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
    return currency === "USD" ? `$${amount}` : `₹${amount}`;
}

function formatPayoutMethod(method: PayoutMethodRecord | null) {
    if (!method) return "Not added";
    if (method.type === "UPI") return `UPI • ${method.upiId || "Pending"}`;
    return `${method.bankName || "Bank"} •••• ${method.accountLast4 || "----"}`;
}


function SettingsPage(props: {
    settings: SettingsData;
    settingsTab: SettingsTab;
    connected: boolean;
    syncing: boolean;
    saved: boolean;
    botEnabled: boolean;
    ownerEmail: string;
    ownerName: string;
    stats: Stats;
    usage: UsageData;
    onSettingsTab: (tab: SettingsTab) => void;
    onSettings: (settings: SettingsData) => void;
    onConnect: () => void;
    onDisconnect: () => void;
    onSync: () => void;
    onSave: () => void;
    onToggleBot: () => void;
    onPasswordUpdate: (password: string) => Promise<void>;
    onToast: (message: string) => void;
}) {
    const { session, signOut } = useAuth();
    const deleteHasPassword = ((session?.user?.app_metadata?.providers as string[] | undefined) || []).includes("email");
    const [profileDraft, setProfileDraft] = useState({
        fullName: props.ownerName || "Creator",
        email: props.ownerEmail || "No email available",
        phone: String(session?.user?.user_metadata?.phone || ""),
    });
    const [profileSaved, setProfileSaved] = useState(profileDraft);
    const [editingProfile, setEditingProfile] = useState(false);
    const [savingProfile, setSavingProfile] = useState(false);
    const [phoneError, setPhoneError] = useState("");
    const [notifications, setNotifications] = useState({
        automationFailures: true,
        leadCaptured: true,
        weeklySummary: true,
        productUpdates: false,
    });
    const [notificationsSaved, setNotificationsSaved] = useState(notifications);
    const [passwordDraft, setPasswordDraft] = useState({ current: "", next: "", confirm: "" });
    const [passwordError, setPasswordError] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [deleteConfirm, setDeleteConfirm] = useState("");
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    useEffect(() => {
        const nextProfile = {
            fullName: props.ownerName || "Creator",
            email: props.ownerEmail || "No email available",
            phone: String(session?.user?.user_metadata?.phone || ""),
        };
        setProfileDraft(nextProfile);
        setProfileSaved(nextProfile);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.ownerEmail, props.ownerName, session?.user?.user_metadata?.phone]);

    const profileDirty = JSON.stringify(profileDraft) !== JSON.stringify(profileSaved);
    const notificationsDirty = JSON.stringify(notifications) !== JSON.stringify(notificationsSaved);
    const handle = props.settings.instagramHandle || (props.connected ? "@dmgennie.in" : "Instagram account");
    const cleanHandle = handle.replace("@", "");
    const dmsUsed = safeNumber(props.usage.dmsThisMonth);
    const contactsUsed = safeNumber(props.usage.contactsThisMonth);
    const dmsLimit = safeNumber(props.usage.dmLimit);
    const contactsLimit = safeNumber(props.usage.contactLimit);
    const dmsProgress = usagePercent(dmsUsed, dmsLimit);
    const contactsProgress = usagePercent(contactsUsed, contactsLimit);

    const menu: Array<{ key: SettingsTab; label: string; icon: ReactNode }> = [
        { key: "profile", label: "Profile", icon: <User className="h-4 w-4" /> },
        { key: "instagram", label: "Instagram", icon: <Instagram className="h-4 w-4" /> },
        { key: "billing", label: "Billing", icon: <CreditCard className="h-4 w-4" /> },
        { key: "security", label: "Security", icon: <Lock className="h-4 w-4" /> },
        { key: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
    ];

    const validatePhone = () => {
        if (!profileDraft.phone.trim()) {
            setPhoneError("");
            return true;
        }
        const valid = /^[+\d][\d\s()-]{7,18}$/.test(profileDraft.phone.trim());
        setPhoneError(valid ? "" : "Enter a valid phone number or leave it blank.");
        return valid;
    };

    const saveProfile = async () => {
        if (!validatePhone()) return;
        setSavingProfile(true);
        try {
            const { error } = await supabase.auth.updateUser({
                data: { full_name: profileDraft.fullName.trim(), phone: profileDraft.phone.trim() },
            });
            if (error) throw error;
            setProfileSaved(profileDraft);
            setEditingProfile(false);
            props.onToast("Profile updated successfully.");
        } catch {
            props.onToast("Unable to save profile. Please try again.");
        } finally {
            setSavingProfile(false);
        }
    };

    const saveNotifications = () => {
        setNotificationsSaved(notifications);
        props.onToast("Settings saved successfully.");
    };

    const savePassword = async () => {
        setPasswordError("");
        if (!passwordDraft.current.trim()) {
            setPasswordError("Current password is required.");
            return;
        }
        if (passwordDraft.next.length < 8) {
            setPasswordError("New password must be at least 8 characters.");
            return;
        }
        if (passwordDraft.next !== passwordDraft.confirm) {
            setPasswordError("Confirm password must match the new password.");
            return;
        }
        setSavingPassword(true);
        try {
            await props.onPasswordUpdate(passwordDraft.next);
            setPasswordDraft({ current: "", next: "", confirm: "" });
        } catch {
            setPasswordError("Unable to update password. Please try again.");
        } finally {
            setSavingPassword(false);
        }
    };

    const openPricing = () => {
        props.onToast("Opening pricing.");
        window.location.href = "/pricing";
    };

    const resetDeleteAccountFlow = () => {
        setDeleteOpen(false);
        setDeletePassword("");
        setDeleteConfirm("");
        setDeleteError("");
    };

    const requestAccountDeletion = async () => {
        setDeleteError("");
        if (deleteHasPassword && !deletePassword.trim()) {
            setDeleteError("Password is required to delete your account.");
            return;
        }
        if (!deleteHasPassword && deleteConfirm.trim().toLowerCase() !== (props.ownerEmail || "").toLowerCase()) {
            setDeleteError("Type your account email exactly to confirm deletion.");
            return;
        }
        setDeletingAccount(true);
        try {
            const response = await fetch(apiUrl("/api/me"), {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${session?.access_token}`,
                },
                body: JSON.stringify(deleteHasPassword ? { password: deletePassword } : { confirm: deleteConfirm }),
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                setDeleteError(data.error || "Unable to delete account. Please try again.");
                setDeletingAccount(false);
                return;
            }
            // Account gone — end the session and leave the app.
            await signOut();
            window.location.href = "/";
        } catch {
            setDeleteError("Unable to delete account. Please try again.");
            setDeletingAccount(false);
        }
    };

    return (
        <PageShell title="Settings" subtitle="Manage your profile, Instagram connection, billing, and security.">
            <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
                <Panel>
                    <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
                        {menu.map((item) => (
                            <button
                                key={item.key}
                                onClick={() => props.onSettingsTab(item.key)}
                                className={cx(
                                    "flex min-w-max items-center gap-3 rounded-card px-4 py-2.5 text-left text-sm font-semibold transition lg:w-full",
                                    props.settingsTab === item.key ? "premium-button text-white" : "text-slate-600 hover:bg-slate-50"
                                )}
                            >
                                {item.icon}
                                {item.label}
                            </button>
                        ))}
                    </div>
                </Panel>
                <div className="space-y-4">
                    <Panel title={menu.find((item) => item.key === props.settingsTab)?.label || "Settings"} action={props.saved ? <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Saved</span> : undefined}>
                    {props.settingsTab === "profile" && (
                        <div className="space-y-5">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div>
                                    <h3 className="text-base font-semibold text-slate-950">Personal Information</h3>
                                    <p className="mt-1 text-sm font-semibold text-slate-500">View and manage your basic account details.</p>
                                </div>
                                {!editingProfile && (
                                    <SecondaryButton onClick={() => setEditingProfile(true)}>
                                        <PenLine className="h-4 w-4" /> Edit
                                    </SecondaryButton>
                                )}
                            </div>

                            {!editingProfile ? (
                                <div className="rounded-card border border-slate-100 bg-slate-50/70 p-4">
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-brand text-lg font-semibold text-white">
                                            {(profileSaved.fullName || "Creator").charAt(0).toUpperCase()}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="truncate text-lg font-semibold text-slate-950">{profileSaved.fullName || "Creator"}</h3>
                                            <p className="mt-1 truncate text-sm font-semibold text-slate-500">{profileSaved.email || "No email available"}</p>
                                        </div>
                                        <span className="inline-flex h-7 w-fit items-center rounded-full bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100">Active account</span>
                                    </div>
                                    <div className="mt-5 grid gap-3 md:grid-cols-3">
                                        <SettingsInfoTile label="Full name" value={profileSaved.fullName || "Creator"} />
                                        <SettingsInfoTile label="Email" value={profileSaved.email || "No email available"} />
                                        <SettingsInfoTile label="Phone" value={profileSaved.phone || "Not added"} />
                                    </div>
                                    <p className="mt-4 text-xs font-semibold text-slate-500">Email changes are handled by support for account safety.</p>
                                </div>
                            ) : (
                                <div className="rounded-card border border-slate-100 bg-white p-4">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field label="Full Name" value={profileDraft.fullName} onChange={(value) => setProfileDraft({ ...profileDraft, fullName: value })} />
                                        <Field label="Email address" value={profileDraft.email} onChange={() => {}} readOnly helper="To change your email, please contact support." />
                                        <Field label="Phone number" value={profileDraft.phone} onChange={(value) => { setProfileDraft({ ...profileDraft, phone: value }); setPhoneError(""); }} placeholder="Not added" error={phoneError} helper="Optional. Used only for account support." />
                                    </div>
                                    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                        <p className="text-xs font-semibold text-slate-500">{profileDirty ? "You have unsaved personal information changes." : "No changes yet."}</p>
                                        <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                            <SecondaryButton onClick={() => { setProfileDraft(profileSaved); setPhoneError(""); setEditingProfile(false); }}>Cancel</SecondaryButton>
                                            <PrimaryButton onClick={saveProfile} disabled={savingProfile || !profileDirty}>
                                                {savingProfile ? <><RefreshCw className="h-4 w-4 animate-spin" /> Saving...</> : "Save Changes"}
                                            </PrimaryButton>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    {props.settingsTab === "instagram" && (
                        <div className="space-y-5">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div>
                                    <h3 className="text-base font-semibold text-slate-950">Instagram Connections</h3>
                                    <p className="mt-1 text-sm font-semibold text-slate-500">Manage your connected Instagram account for DM automation.</p>
                                </div>
                            </div>
                            {props.connected ? (
                                <div className="rounded-card border border-slate-100 bg-white p-4 shadow-rest">
                                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                                        <div className="flex min-w-0 items-center gap-4">
                                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-brand text-lg font-semibold text-white shadow-rest">
                                                {cleanHandle.charAt(0).toUpperCase() || "D"}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3 className="truncate font-semibold text-slate-950">{handle}</h3>
                                                    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Connected</span>
                                                    <span className="inline-flex h-6 items-center rounded-full bg-brand-soft px-2 text-[11px] font-semibold text-brand">Meta API Active</span>
                                                </div>
                                                <p className="mt-1 text-sm font-semibold text-slate-500">{typeof props.stats.followers === "number" ? `${formatMetric(props.stats.followers)} followers` : "Followers unavailable"} · Refresh to sync latest data</p>
                                                <p className="mt-1 text-xs font-semibold text-slate-400">Connected through secure Meta OAuth. No Instagram password stored.</p>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <SecondaryButton onClick={props.onSync}><RefreshCw className={cx("h-4 w-4", props.syncing && "animate-spin")} /> Refresh</SecondaryButton>
                                            <DangerButton onClick={props.onDisconnect}><Trash2 className="h-4 w-4" /> Disconnect</DangerButton>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <EmptyState
                                    icon={<Instagram className="h-6 w-6" />}
                                    title="No Instagram account connected"
                                    copy="Connect your Instagram business account to start automating DMs."
                                    action="Connect Instagram"
                                    onAction={props.onConnect}
                                />
                            )}
                            <p className="px-1 text-xs font-semibold text-slate-400">Need to manage multiple Instagram accounts? That's available on Enterprise — <a href="mailto:support@dmgennie.in?subject=DM-GENIE%20Enterprise%20Plan" className="font-semibold text-slate-600 underline">contact us</a>.</p>
                        </div>
                    )}
                    {props.settingsTab === "billing" && (
                        <div className="space-y-4">
                            <div className="rounded-card border border-slate-100 bg-white p-5 shadow-rest">
                                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                                    <div>
                                        <span className="inline-flex h-7 items-center rounded-full bg-slate-100 px-3 text-xs font-semibold text-slate-700">Starter</span>
                                        <h3 className="mt-3 text-xl font-semibold text-slate-950">Plan & Usage</h3>
                                        <p className="mt-1 text-sm font-semibold text-slate-500">Your current plan, limits, and billing actions in one place.</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <PrimaryButton compact onClick={openPricing}><Crown className="h-4 w-4" /> Upgrade Plan</PrimaryButton>
                                        <SecondaryButton onClick={() => props.onToast("Billing portal opened.")}>Manage Billing</SecondaryButton>
                                    </div>
                                </div>
                                <div className="mt-5 grid gap-3 md:grid-cols-3">
                                    <UsageMiniCard title="Monthly DMs" value={formatUsage(dmsUsed, dmsLimit)} progress={dmsProgress} />
                                    <UsageMiniCard title="Contacts" value={formatUsage(contactsUsed, contactsLimit)} progress={contactsProgress} />
                                    <UsageMiniCard title="IG Accounts" value={`${props.connected ? 1 : 0} / 1`} progress={props.connected ? 100 : 1} />
                                </div>
                                <div className="mt-5 rounded-card border border-emerald-100 bg-emerald-50/60 p-4">
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <h3 className="font-semibold text-slate-950">Subscription status</h3>
                                            <p className="mt-1 text-sm font-semibold text-slate-500">Trial active · No active paid subscription yet.</p>
                                        </div>
                                        <button type="button" onClick={openPricing} className="inline-flex h-10 items-center justify-center rounded-control bg-white px-4 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-100 transition">
                                            Activate Subscription
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="rounded-card border border-dashed border-slate-200 bg-slate-50/80 p-5 text-center">
                                <h3 className="font-semibold text-slate-950">No invoices found yet.</h3>
                                <p className="mt-1 text-sm font-semibold text-slate-500">Invoices will appear here after your first paid subscription payment.</p>
                            </div>
                        </div>
                    )}
                    {props.settingsTab === "security" && (
                        <div className="space-y-5">
                            <div className="rounded-card border border-emerald-100 bg-emerald-50/60 p-5">
                                <div className="flex items-start gap-3">
                                    <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-emerald-600" />
                                    <div>
                                        <h3 className="font-semibold text-slate-950">Secure OAuth Authentication</h3>
                                        <p className="mt-1 text-sm font-semibold leading-6 text-slate-500">DM-GENIE uses official Meta OAuth for Instagram and never stores Instagram passwords.</p>
                                    </div>
                                </div>
                            </div>
                            <div className="rounded-card border border-slate-100 bg-white p-4">
                                <h3 className="font-semibold text-slate-950">Password</h3>
                                <p className="mt-1 text-sm font-semibold text-slate-500">Update your DM-GENIE account password for email login.</p>
                                <div className="mt-4 grid gap-4 md:grid-cols-3">
                                    <Field label="Current password" type="password" value={passwordDraft.current} onChange={(value) => setPasswordDraft({ ...passwordDraft, current: value })} />
                                    <Field label="New password" type="password" value={passwordDraft.next} onChange={(value) => setPasswordDraft({ ...passwordDraft, next: value })} />
                                    <Field label="Confirm password" type="password" value={passwordDraft.confirm} onChange={(value) => setPasswordDraft({ ...passwordDraft, confirm: value })} error={passwordError} />
                                </div>
                                <div className="mt-4 flex justify-end">
                                    <PrimaryButton onClick={savePassword} disabled={savingPassword}>
                                        {savingPassword ? <><RefreshCw className="h-4 w-4 animate-spin" /> Updating...</> : "Update Password"}
                                    </PrimaryButton>
                                </div>
                            </div>
                            <div className="rounded-card border border-rose-100 bg-rose-50/50 p-5">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <h3 className="font-semibold text-rose-700">Danger Zone</h3>
                                        <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">Permanently delete your DM-GENIE account and all its data after re-confirming your identity. This cannot be undone.</p>
                                    </div>
                                    <DangerButton onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete DM-GENIE Account</DangerButton>
                                </div>
                            </div>
                        </div>
                    )}
                    {props.settingsTab === "notifications" && (
                        <div className="space-y-4">
                            <ToggleRow title="Automation Enabled" copy="Globally enable or disable automated DMs." active={props.botEnabled} onClick={props.onToggleBot} />
                            <ToggleRow title="Email me when automation fails" copy="Get notified when a message cannot be delivered." active={notifications.automationFailures} onClick={() => setNotifications({ ...notifications, automationFailures: !notifications.automationFailures })} />
                            <ToggleRow title="Email me when a lead is captured" copy="Know when a contact shares their email or details." active={notifications.leadCaptured} onClick={() => setNotifications({ ...notifications, leadCaptured: !notifications.leadCaptured })} />
                            <ToggleRow title="Email me weekly analytics summary" copy="Receive a digest of messages, clicks, and leads." active={notifications.weeklySummary} onClick={() => setNotifications({ ...notifications, weeklySummary: !notifications.weeklySummary })} />
                            <ToggleRow title="Product updates" copy="Occasional updates about new DM-GENIE features." active={notifications.productUpdates} onClick={() => setNotifications({ ...notifications, productUpdates: !notifications.productUpdates })} />
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <p className="text-xs font-semibold text-slate-500">{notificationsDirty ? "You have unsaved notification changes." : "Notification preferences are up to date."}</p>
                                <PrimaryButton onClick={saveNotifications} disabled={!notificationsDirty}>Save Notifications</PrimaryButton>
                            </div>
                        </div>
                    )}
                </Panel>
                </div>
            </div>
            {deleteOpen && (
                <ModalShell onClose={resetDeleteAccountFlow}>
                    <div>
                        <div className="text-center">
                            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-rose-50 text-rose-600 ring-1 ring-rose-100">
                            <AlertTriangle className="h-6 w-6" />
                            </span>
                            <h2 className="mt-5 text-2xl font-semibold text-slate-950">Delete DM-GENIE Account?</h2>
                            <p className="mx-auto mt-2 max-w-lg text-sm font-semibold leading-6 text-slate-500">
                                This permanently deletes <span className="font-semibold text-slate-700">{profileSaved.email || "your account"}</span> and all its automations, contacts, and activity. This cannot be undone.
                            </p>
                        </div>
                        <div className="mx-auto mt-6 max-w-md space-y-4">
                            {deleteHasPassword ? (
                                <Field label="Account password" type="password" value={deletePassword} onChange={(value) => { setDeletePassword(value); setDeleteError(""); }} helper="Re-enter your password to confirm." />
                            ) : (
                                <Field label="Confirm your email" value={deleteConfirm} onChange={(value) => { setDeleteConfirm(value); setDeleteError(""); }} placeholder={props.ownerEmail || "you@example.com"} helper="Type your account email exactly to confirm." />
                            )}
                            {deleteError && <p className="rounded-card border border-rose-100 bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{deleteError}</p>}
                            <div className="rounded-card border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800">
                                Deletion is permanent and immediate. Make sure you have exported anything you need first.
                            </div>
                        </div>
                        <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
                            <SecondaryButton onClick={resetDeleteAccountFlow}>Cancel</SecondaryButton>
                            {/* Press-and-hold is the final confirmation; it fires once the fill completes. */}
                            <HoldButton
                                onHold={requestAccountDeletion}
                                disabled={deletingAccount || (deleteHasPassword ? !deletePassword.trim() : !deleteConfirm.trim())}
                                icon={<Trash2 className="h-4 w-4" />}
                                doneIcon={<RefreshCw className="h-4 w-4 animate-spin" />}
                                doneLabel="Deleting..."
                                backgroundColor="rgb(255 241 242)"
                                textColor="rgb(190 18 60)"
                                fillColor="rgb(225 29 72)"
                                radius={12}
                                holdTime={1500}
                            >
                                Hold to delete account
                            </HoldButton>
                        </div>
                    </div>
                </ModalShell>
            )}
        </PageShell>
    );
}

function HelpPage({ query, openFaq, onQuery, onOpenFaq }: { query: string; openFaq: number; onQuery: (value: string) => void; onOpenFaq: (index: number) => void }) {
    const [captchaStatus, setCaptchaStatus] = useState<'idle' | 'loading' | 'checked'>('idle');
    const [showAllFaqs, setShowAllFaqs] = useState(false);
    const [formData, setFormData] = useState({
        topic: '',
        message: '',
        userType: [] as string[],
        firstName: '',
        lastName: '',
        email: '',
        phone: ''
    });
    const [errors, setErrors] = useState<string[]>([]);
    const [submitSuccess, setSubmitSuccess] = useState(false);
    const [showErrorAlert, setShowErrorAlert] = useState(false);
    
    const handleCaptcha = () => {
        if (captchaStatus !== 'idle') return;
        setCaptchaStatus('loading');
        setTimeout(() => setCaptchaStatus('checked'), 1200);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
        setErrors(prev => prev.filter(err => !err.includes(name)));
    };

    const handleCheckboxChange = (option: string) => {
        setFormData(prev => ({
            ...prev,
            userType: prev.userType.includes(option)
                ? prev.userType.filter(item => item !== option)
                : [...prev.userType, option]
        }));
        setErrors(prev => prev.filter(err => !err.includes('userType')));
    };

    const handleCancel = () => {
        setFormData({
            topic: '',
            message: '',
            userType: [],
            firstName: '',
            lastName: '',
            email: '',
            phone: ''
        });
        setCaptchaStatus('idle');
        setErrors([]);
        setShowErrorAlert(false);
    };

    const validateForm = () => {
        const newErrors: string[] = [];

        if (!formData.topic.trim()) {
            newErrors.push('topic');
        }
        if (!formData.message.trim()) {
            newErrors.push('message');
        }
        if (formData.userType.length === 0) {
            newErrors.push('userType');
        }
        if (!formData.firstName.trim()) {
            newErrors.push('firstName');
        }
        if (!formData.lastName.trim()) {
            newErrors.push('lastName');
        }
        if (!formData.email.trim()) {
            newErrors.push('email');
        }
        if (!formData.phone.trim()) {
            newErrors.push('phone');
        }
        if (captchaStatus !== 'checked') {
            newErrors.push('captcha');
        }

        setErrors(newErrors);
        if (newErrors.length > 0) {
            setShowErrorAlert(true);
            setTimeout(() => setShowErrorAlert(false), 5000);
        }
        return newErrors.length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!validateForm()) {
            return;
        }

        setSubmitSuccess(true);
        
        setTimeout(() => {
            setFormData({
                topic: '',
                message: '',
                userType: [],
                firstName: '',
                lastName: '',
                email: '',
                phone: ''
            });
            setCaptchaStatus('idle');
            setSubmitSuccess(false);
        }, 3000);
    };

    const faqs = [
        ["How do I connect Instagram?", "Go to Settings and connect via Meta OAuth."],
        ["Can I send links automatically?", "Yes, use comment triggers for instant DMs."],
        ["Is my data secure?", "Yes, we use official Meta APIs only."],
        ["How do I upgrade my plan?", "Visit the Billing section in Settings."],
        ["Can I use multiple accounts?", "Pro users can connect multiple accounts."],
        ["Why did a DM fail?", "Usually due to privacy or closed DMs."],
    ];

    const sectionLabel = "block text-[16px] font-semibold uppercase tracking-tighter text-slate-950 mb-4 ml-1";

    return (
        <div className="w-full max-w-[1500px] mx-auto">
            <PageShell title="Help & Support" subtitle="Get in touch with the DM-GENIE team.">
                {/* ERROR ALERT - PROFESSIONAL DESIGN */}
                {showErrorAlert && (
                    <div className="fixed top-6 right-6 z-[100] animate-in slide-in-from-top-2 fade-in duration-300">
                        <div className="bg-white rounded-card border-2 border-red-200 shadow-overlay shadow-red-500/10 p-5 max-w-sm">
                            <div className="flex items-start gap-4">
                                <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                                    <AlertCircle className="h-5 w-5 text-red-600" />
                                </div>
                                <div className="flex-1">
                                    <h4 className="text-sm font-semibold text-slate-950 mb-1">Please Complete All Fields</h4>
                                    <p className="text-xs font-medium text-slate-500">Make sure all required fields are filled in before submitting.</p>
                                </div>
                                <button 
                                    onClick={() => setShowErrorAlert(false)}
                                    className="text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* SUCCESS MODAL - PROFESSIONAL DESIGN */}
                {submitSuccess && (
                    <div className="fixed inset-0 flex items-center justify-center z-[100] bg-black/20 backdrop-blur-sm">
                        <div className="bg-white rounded-card p-10 shadow-overlay animate-in fade-in zoom-in duration-300 max-w-sm">
                            <div className="flex flex-col items-center gap-5">
                                <div className="h-20 w-20 rounded-full bg-emerald-50 flex items-center justify-center">
                                    <Check className="h-10 w-10 text-emerald-600" />
                                </div>
                                <div className="text-center">
                                    <h3 className="text-2xl font-semibold text-slate-950 mb-2">Message Sent!</h3>
                                    <p className="text-sm font-medium text-slate-500">Your message has been submitted successfully. We'll get back to you soon!</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-4 grid gap-8 lg:grid-cols-[1fr_360px] items-stretch w-full min-h-[600px]">
                    
                    {/* LEFT SIDE: STRETCHED & VALIDATED CONTACT FORM */}
                    <div className="rounded-[2.5rem] border border-slate-100 bg-white p-10 shadow-raised flex flex-col justify-between w-full">
                        <div className="w-full">
                            <div className="flex items-center justify-between mb-10">
                                <div>
                                    <h2 className="text-4xl font-semibold uppercase tracking-[-0.03em] text-slate-950">Contact Us</h2>
                                    <p className="mt-1 text-base font-medium text-slate-400">We'd love to hear from you.</p>
                                </div>
                                <a href="tel:+910000000000" className="flex items-center gap-2 rounded-full border-2 border-slate-950 px-8 py-2.5 text-xs font-semibold uppercase tracking-widest hover:bg-slate-950 hover:text-white transition-all">
                                    <Headphones className="h-4 w-4" /> Call Us
                                </a>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-16 gap-y-8 w-full">
                                {/* Column 1: Topic & Message */}
                                <div className="space-y-8">
                                    <div>
                                        <label className={sectionLabel}>Select a Topic</label>
                                        <div className={`w-fit rounded-control ${errors.includes('topic') ? 'ring-2 ring-red-500' : ''}`}>
                                            <GlideSelect
                                                options={[
                                                    { value: "general", label: "General Question" },
                                                    { value: "tech", label: "Technical Issue" },
                                                    { value: "billing", label: "Billing & Subscription" },
                                                    { value: "partner", label: "Partnership Inquiry" },
                                                ]}
                                                value={formData.topic}
                                                onChange={(value: string) => {
                                                    setFormData(prev => ({ ...prev, topic: value }));
                                                    setErrors(prev => prev.filter(err => !err.includes('topic')));
                                                }}
                                                placeholder="Choose a topic..."
                                                size="lg"
                                                menuWidth={240}
                                                ariaLabel="Topic"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className={sectionLabel}>Your Message</label>
                                        <div className={`rounded-card border-2 p-4 focus-within:border-brand focus-within:bg-white transition-all duration-200 ${errors.includes('message') ? 'border-red-300 bg-red-50/30' : 'border-slate-100 bg-slate-50/30 focus-within:border-slate-950'}`}>
                                            <textarea 
                                                name="message"
                                                value={formData.message}
                                                onChange={handleInputChange}
                                                required
                                                placeholder="How can we help you today?" 
                                                className="w-full h-32 bg-transparent outline-none resize-none text-sm font-medium text-slate-600 placeholder:text-slate-300"
                                            ></textarea>
                                        </div>
                                    </div>

                                    {/* FIXED RECAPTCHA - CLICK ANYWHERE ON THIS BOX */}
                                    <div 
                                        onClick={handleCaptcha}
                                        className={`flex items-center justify-between gap-4 rounded border-2 p-3 w-[300px] shadow-rest select-none cursor-pointer transition-all duration-200 ${errors.includes('captcha') ? 'border-red-300 bg-red-50' : 'border-slate-300 bg-slate-50 hover:bg-slate-100'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="h-7 w-7 rounded-[2px] border-2 border-slate-300 bg-white transition-all flex items-center justify-center overflow-hidden">
                                                {captchaStatus === 'loading' && <RefreshCw className="h-5 w-5 text-brand animate-spin" />}
                                                {captchaStatus === 'checked' && <Check className="h-6 w-6 text-emerald-600 stroke-[4px]" />}
                                            </div>
                                            <span className="text-[14px] font-normal text-[#222]">I'm not a robot</span>
                                        </div>
                                        <div className="flex flex-col items-center opacity-80">
                                            <img src="https://www.gstatic.com/recaptcha/api2/logo_48.png" alt="recaptcha" className="h-8 w-8" />
                                            <span className="text-[8px] text-[#555] mt-0.5 font-medium">reCAPTCHA</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Column 2: Checkboxes & Contact Info */}
                                <div className="space-y-10">
                                    <div>
                                        <label className={sectionLabel}>Let us know you better</label>
                                        <div className="grid grid-cols-2 gap-y-5 gap-x-8">
                                            {["Creator", "Partner", "Media", "Other"].map((option  ) => (
                                                <label key={option} className="flex items-center gap-3 cursor-pointer group">
                                                    <div className={`relative flex h-5 w-5 items-center justify-center rounded-control border-2 bg-white transition-all duration-200 group-hover:border-brand ${errors.includes('userType') ? 'border-red-400' : 'border-slate-300'}`}>
                                                        <input 
                                                            type="checkbox" 
                                                            checked={formData.userType.includes(option)}
                                                            onChange={() => handleCheckboxChange(option)}
                                                            className="peer absolute h-full w-full opacity-0 cursor-pointer" 
                                                        />
                                                        <div className="h-2.5 w-2.5 rounded-control bg-brand opacity-0 peer-checked:opacity-100 transition-all scale-50 peer-checked:scale-100 shadow-rest"></div>
                                                    </div>
                                                    <span className="text-sm font-bold text-slate-500 group-hover:text-slate-950 transition-colors">{option}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <label className={sectionLabel}>Contact Info</label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <input 
                                                    name="firstName"
                                                    value={formData.firstName}
                                                    onChange={handleInputChange}
                                                    required 
                                                    type="text" 
                                                    placeholder="First Name" 
                                                    className={`w-full rounded-control border-2 bg-slate-50/30 p-3.5 text-sm font-medium text-slate-600 outline-none focus:bg-white transition-all duration-200 ${errors.includes('firstName') ? 'border-red-300 focus:border-red-400' : 'border-slate-100 focus:border-slate-950'}`} 
                                                />
                                            </div>
                                            <div>
                                                <input 
                                                    name="lastName"
                                                    value={formData.lastName}
                                                    onChange={handleInputChange}
                                                    required 
                                                    type="text" 
                                                    placeholder="Last Name" 
                                                    className={`w-full rounded-control border-2 bg-slate-50/30 p-3.5 text-sm font-medium text-slate-600 outline-none focus:bg-white transition-all duration-200 ${errors.includes('lastName') ? 'border-red-300 focus:border-red-400' : 'border-slate-100 focus:border-slate-950'}`} 
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <input 
                                                name="email"
                                                value={formData.email}
                                                onChange={handleInputChange}
                                                required 
                                                type="email" 
                                                placeholder="Email Address" 
                                                className={`w-full rounded-control border-2 bg-slate-50/30 p-3.5 text-sm font-medium text-slate-600 outline-none focus:bg-white transition-all duration-200 ${errors.includes('email') ? 'border-red-300 focus:border-red-400' : 'border-slate-100 focus:border-slate-950'}`} 
                                            />
                                        </div>
                                        <div>
                                            <input 
                                                name="phone"
                                                value={formData.phone}
                                                onChange={handleInputChange}
                                                required 
                                                type="tel" 
                                                placeholder="Phone Number" 
                                                className={`w-full rounded-control border-2 bg-slate-50/30 p-3.5 text-sm font-medium text-slate-600 outline-none focus:bg-white transition-all duration-200 ${errors.includes('phone') ? 'border-red-300 focus:border-red-400' : 'border-slate-100 focus:border-slate-950'}`} 
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* BUTTONS: IMPRESSIVE & CLEAN */}
                        <div className="flex items-center justify-end gap-6 mt-10 pt-8 border-t border-slate-50">
                            <button 
                                type="button" 
                                onClick={handleCancel}
                                className="px-12 py-4 rounded-card bg-slate-50 text-slate-500 font-semibold uppercase tracking-widest text-[10px] hover:bg-slate-100 hover:text-slate-600 transition-all active:scale-95"
                            >
                                Cancel
                            </button>
                            <button type="submit" className="fx-btn px-28 py-5 rounded-card bg-brand text-white font-semibold uppercase tracking-widest text-[11px] shadow-overlay hover:brightness-105 transition-all active:scale-95 flex items-center gap-3">
                                Submit Message
                                <Send className="h-5 w-5 opacity-80" />
                            </button>
                        </div>
                    </div>

                    {/* RIGHT SIDE: FAQ (HALF) + SUPPORT JOURNEY (HALF) */}
                    <div className="flex flex-col gap-6 h-full relative">
                        {/* FAQ SECTION - HALF HEIGHT */}
                        <div className={`rounded-[2.5rem] border border-slate-100 bg-white p-8 shadow-raised flex-1 flex flex-col transition-all duration-300 ${showAllFaqs ? 'blur-sm opacity-50 pointer-events-none' : ''}`}>
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-semibold text-slate-950 flex items-center gap-3">
                                    <CircleHelp className="h-5 w-5 text-brand" />
                                    Quick FAQ
                                </h3>
                                <button 
                                    type="button"
                                    onClick={() => setShowAllFaqs(true)}
                                    className="text-[12px] font-semibold uppercase tracking-widest text-brand hover:text-brand-hover hover:bg-brand-soft px-4 py-2 rounded-full transition-all"
                                >
                                    See More
                                </button>
                            </div>
                            <div className="space-y-6 flex-1 overflow-y-auto">
                                {faqs.slice(0, 2).map(([question, answer], index) => (
                                    <div key={index} className="group cursor-default pb-4 border-b border-slate-100 last:border-0">
                                        <h4 className="text-[14px] font-semibold text-slate-950 mb-1.5 group-hover:text-brand transition-colors leading-tight">{question}</h4>
                                        <p className="text-[12px] font-bold leading-relaxed text-slate-400 group-hover:text-slate-600 transition-colors">{answer}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* SUPPORT JOURNEY SECTION - HALF HEIGHT */}
                        <div className={`rounded-[2.5rem] border border-slate-100 bg-white p-8 shadow-raised flex-1 flex flex-col justify-between transition-all duration-300 ${showAllFaqs ? 'blur-sm opacity-50 pointer-events-none' : ''}`}>
                            <div>
                                <h3 className="text-lg font-semibold text-slate-950 mb-8 flex items-center gap-3 text-center justify-center">
                                    <span className="text-brand">Support Journey</span>
                                </h3>
                                <div className="flex flex-col items-center gap-6 relative flex-1 justify-center">
                                    <div className="absolute top-0 bottom-0 w-[2px] bg-brand/30"></div>
                                    
                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <div className="h-8 w-8 rounded-full bg-brand-soft flex items-center justify-center border-2 border-brand/25 text-brand shadow-raised">
                                            <Send className="h-3.5 w-3.5" />
                                        </div>
                                        <p className="mt-2 text-[11px] font-semibold uppercase text-slate-950">Sent</p>
                                    </div>
                                    
                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <div className="h-8 w-8 rounded-full bg-amber-50 flex items-center justify-center border-2 border-amber-200 text-amber-600 shadow-raised">
                                            <RefreshCw className="h-3.5 w-3.5" />
                                        </div>
                                        <p className="mt-2 text-[11px] font-semibold uppercase text-slate-950">Review</p>
                                    </div>
                                    
                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <div className="h-8 w-8 rounded-full bg-emerald-50 flex items-center justify-center border-2 border-emerald-200 text-emerald-600 shadow-raised">
                                            <Check className="h-3.5 w-3.5" />
                                        </div>
                                        <p className="mt-2 text-[11px] font-semibold uppercase text-slate-950">Solved</p>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="mt-6 pt-6 border-t border-slate-100 flex justify-center gap-6">
                                <Mail className="h-5 w-5 text-slate-300 hover:text-brand cursor-pointer transition-all" />
                                <MessageCircle className="h-5 w-5 text-slate-300 hover:text-brand cursor-pointer transition-all" />
                                <Instagram className="h-5 w-5 text-slate-300 hover:text-brand cursor-pointer transition-all" />
                            </div>
                        </div>

                        {/* ALL FAQs MODAL OVERLAY */}
                        {showAllFaqs && (
                            <div className="absolute inset-0 rounded-[2.5rem] bg-white/95 backdrop-blur-md p-8 shadow-raised flex flex-col z-50 animate-in fade-in duration-300">
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-lg font-semibold text-slate-950 flex items-center gap-3">
                                        <CircleHelp className="h-5 w-5 text-brand" />
                                        All FAQs
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={() => setShowAllFaqs(false)}
                                        className="text-[12px] font-semibold uppercase tracking-widest text-slate-500 hover:text-slate-950 px-4 py-2 rounded-full hover:bg-slate-100 transition-all"
                                    >
                                        Close
                                    </button>
                                </div>
                                <div className="space-y-6 overflow-y-auto flex-1 pr-2">
                                    {faqs.map(([question, answer], index) => (
                                        <div key={index} className="group cursor-default pb-4 border-b border-slate-100 last:border-0">
                                            <h4 className="text-[14px] font-semibold text-slate-950 mb-1.5 group-hover:text-brand transition-colors leading-tight">{question}</h4>
                                            <p className="text-[12px] font-bold leading-relaxed text-slate-400 group-hover:text-slate-600 transition-colors">{answer}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                </form>
            </PageShell>
        </div>
    );
}

function PageShell({ title, subtitle, action, tourKey, children }: { title: string; subtitle: string; action?: ReactNode; tourKey?: string; children: ReactNode }) {
    return (
        <div className="space-y-4">
            <header data-tour="page-header" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:pr-28">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-slate-950 sm:text-[32px]">{title}</h1>
                        {tourKey && <TourReplayButton tourKey={tourKey} />}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-500">{subtitle}</p>
                </div>
                {action && <div data-tour="page-action">{action}</div>}
            </header>
            {children}
        </div>
    );
}

// A small "?" beside a section heading that replays that page's tutorial.
function TourReplayButton({ tourKey }: { tourKey: string }) {
    return (
        <button
            onClick={() => startTour(tourKey, true)}
            title="Replay tutorial"
            aria-label="Replay tutorial"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-brand hover:text-brand"
        >
            <CircleHelp className="h-4 w-4" />
        </button>
    );
}

function Panel({ title, action, children }: { title?: string; action?: ReactNode; children?: ReactNode }) {
    return (
        <section className="rounded-card border border-white bg-white p-4 shadow-raised sm:p-5">
            {(title || action) && (
                <div className="mb-4 flex items-center justify-between gap-4">
                    {title && <h2 className="text-lg font-semibold text-slate-950">{title}</h2>}
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

type ActionButtonProps = { children: ReactNode; onClick?: () => void; disabled?: boolean; loading?: boolean };

// Label stays in the layout (invisible) under the spinner so the button doesn't change width.
function ButtonContent({ children, loading }: { children: ReactNode; loading?: boolean }) {
    return (
        <>
            <span className={cx("inline-flex items-center justify-center gap-2", loading && "invisible")}>{children}</span>
            {loading && <span className="absolute inset-0 flex items-center justify-center"><RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /></span>}
        </>
    );
}

function PrimaryButton({ children, onClick, compact, disabled, loading }: ActionButtonProps & { compact?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            className={cx(
                "relative inline-flex items-center justify-center gap-2 rounded-card bg-brand text-sm font-semibold text-white shadow-raised transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-55",
                loading && "disabled:cursor-wait disabled:opacity-80",
                compact ? "px-3.5 py-2" : "px-4 py-2.5"
            )}
        >
            <ButtonContent loading={loading}>{children}</ButtonContent>
        </button>
    );
}

function SecondaryButton({ children, onClick, disabled, loading }: ActionButtonProps) {
    return (
        <button type="button" onClick={onClick} disabled={disabled || loading} aria-busy={loading || undefined} className={cx("relative inline-flex items-center justify-center gap-2 rounded-card border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55", loading && "disabled:cursor-wait disabled:opacity-80")}>
            <ButtonContent loading={loading}>{children}</ButtonContent>
        </button>
    );
}

function DangerButton({ children, onClick, disabled, loading }: ActionButtonProps) {
    return (
        <button type="button" onClick={onClick} disabled={disabled || loading} aria-busy={loading || undefined} className={cx("relative inline-flex items-center justify-center gap-2 rounded-card border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-55", loading && "disabled:cursor-wait disabled:opacity-80")}>
            <ButtonContent loading={loading}>{children}</ButtonContent>
        </button>
    );
}

function SearchBox({ value, onChange, placeholder, compact = false }: { value: string; onChange: (value: string) => void; placeholder: string; compact?: boolean }) {
    return (
        <label className={cx("relative block", compact && "min-w-[220px]")}>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-card border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm font-bold outline-none transition focus:border-brand/40 focus:ring-4 focus:ring-brand/10" />
        </label>
    );
}

function SelectBox({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: string[] }) {
    // Labels are capitalized for display ("all" → "All"); values stay as passed.
    const items = options.map((option) => ({ value: option, label: option.charAt(0).toUpperCase() + option.slice(1) }));
    return <GlideSelect className="glide-select--block" options={items} value={value} onChange={onChange} size="lg" radius={14} menuWidth={220} ariaLabel={items.find((item) => item.value === value)?.label || "Select"} />;
}

function StatusBadge({ status }: { status: "Live" | "Paused" | "Draft" }) {
    const classes = status === "Live" ? "bg-emerald-50 text-emerald-700" : status === "Paused" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600";
    return <span className={cx("inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold", classes)}>{status}</span>;
}

function IconButton({ children, onClick, danger, title, loading }: { children: ReactNode; onClick?: () => void; danger?: boolean; title?: string; loading?: boolean }) {
    return <button type="button" title={title} aria-label={title || "Action"} aria-busy={loading || undefined} disabled={loading} onClick={onClick} className={cx("flex h-9 w-9 items-center justify-center rounded-control transition disabled:cursor-wait disabled:opacity-60", danger ? "text-rose-500 hover:bg-rose-50" : "text-slate-500 hover:bg-slate-100 hover:text-slate-950")}>{loading ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : children}</button>;
}

function EmptyState({ icon, title, copy, action, onAction }: { icon: ReactNode; title: string; copy: string; action?: string; onAction?: () => void }) {
    return (
        <div className="rounded-card border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-card bg-white text-brand shadow-rest">{icon}</span>
            <h3 className="mt-4 text-lg font-semibold text-slate-950">{title}</h3>
            <p className="mx-auto mt-2 max-w-md text-sm font-medium leading-6 text-slate-500">{copy}</p>
            {action && <button type="button" onClick={onAction} className="fx-btn mt-5 rounded-card bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover">{action}</button>}
        </div>
    );
}

function Label({ children }: { children: ReactNode }) {
    return <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{children}</label>;
}

function Field({
    label,
    value,
    onChange,
    type = "text",
    placeholder,
    helper,
    error,
    readOnly,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    type?: string;
    placeholder?: string;
    helper?: string;
    error?: string;
    readOnly?: boolean;
}) {
    return (
        <div>
            <Label>{label}</Label>
            <input
                type={type}
                className={cx(inputCls, readOnly && "cursor-not-allowed bg-slate-50 text-slate-500")}
                value={value}
                placeholder={placeholder}
                readOnly={readOnly}
                onChange={(e) => onChange(e.target.value)}
                aria-invalid={Boolean(error)}
            />
            {error ? <p className="mt-1.5 text-xs font-bold text-rose-600">{error}</p> : helper ? <p className="mt-1.5 text-xs font-semibold text-slate-500">{helper}</p> : null}
        </div>
    );
}

function SettingsInfoTile({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-card border border-white bg-white px-3.5 py-3 shadow-rest">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</p>
            <p className="mt-1 truncate text-sm font-semibold text-slate-950">{value}</p>
        </div>
    );
}

function UsageMiniCard({ title, value, progress }: { title: string; value: string; progress: number }) {
    return (
        <div className="rounded-card border border-slate-100 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{title}</p>
                <span className="text-sm font-semibold text-slate-950">{value}</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
            </div>
        </div>
    );
}

function ToggleRow({ title, copy, active, onClick }: { title: string; copy: string; active: boolean; onClick: () => void }) {
    return (
        <div className="flex items-center justify-between gap-4 rounded-card border border-slate-100 bg-slate-50 p-4">
            <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm font-medium text-slate-500">{copy}</p>
            </div>
            <ToggleSwitch active={active} onClick={onClick} label={`Toggle ${title}`} />
        </div>
    );
}
