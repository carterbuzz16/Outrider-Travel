/**
 * The Outrider design system.
 *
 * Tokens live in app/globals.css (brand → semantic → scheme) and are surfaced
 * to Tailwind in tailwind.config.ts. Nothing in here hard-codes a hex.
 */
export { default as Logo, OutriderMark, OutriderWordmark } from "./Logo";
export { default as CampusMarquee } from "./CampusMarquee";
export type { LogoTone } from "./Logo";

export { default as Button } from "./Button";
export type { ButtonProps, ButtonVariant, ButtonSize } from "./Button";

export { default as NavBar, DEFAULT_LINKS } from "./NavBar";
export type { NavLink } from "./NavBar";

export { default as Footer } from "./Footer";

export { default as TripCard } from "./TripCard";
export type { Trip } from "./TripCard";

export { default as Gallery } from "./Gallery";
export type { GalleryImage } from "./Gallery";
export { default as Hero } from "./Hero";
export { default as HeroVideo } from "./HeroVideo";
export { default as VideoBand } from "./VideoBand";
export { default as SplitHeading } from "./SplitHeading";
export { default as HeroSlideshow } from "./HeroSlideshow";
export type { Slide } from "./HeroSlideshow";
export { default as Plate } from "./Plate";
export type { PlateImage } from "./Plate";
export { default as Comparison } from "./Comparison";
export { default as ComparisonTable } from "./ComparisonTable";
export type { ComparisonRow } from "./Comparison";
export { default as EditorialPair } from "./EditorialPair";
export { default as TierTable, TAKEN_NOTE } from "./TierTable";
export type { TierView } from "./TierTable";
export { default as RoomShowcase, RoomPanel } from "./RoomShowcase";
export type { PenthouseView, RoomView, ShowcaseRoom } from "./RoomShowcase";
export { default as RoomPhotos, RoomPhotosButton } from "./RoomPhotos";
export type { RoomPhoto } from "./RoomPhotos";

export { default as SectionDivider } from "./SectionDivider";
export { default as Stamp } from "./Stamp";

export { default as Skeleton, SkeletonGroup } from "./Skeleton";

export { default as Badge, StatusBadge, TRIP_STATUS } from "./Badge";
export type { BadgeTone, TripStatus } from "./Badge";

export { Field, Input, InlineInput, Textarea, Select, Checkbox } from "./Field";
export { CheckControl, RadioControl, CheckRow } from "./Choice";
export { default as Facts } from "./Facts";
export type { Fact } from "./Facts";
export { default as ScheduleTable } from "./ScheduleTable";
export type { ScheduleRow } from "./ScheduleTable";
export { default as AmountDue } from "./AmountDue";

export { default as Dialog } from "./Dialog";
export { default as Alert } from "./Alert";
export type { AlertTone } from "./Alert";

export { ToastProvider, useToast } from "./Toast";

export { default as Reveal } from "./Reveal";
export { default as Tabs } from "./Tabs";
export type { TabItem } from "./Tabs";

// Renders only when lib/consent.ts sets TRACKING_ENABLED — see the audit note
// at the top of that file for why it is currently off.
export { default as CookieConsent } from "./CookieConsent";
export { cn } from "./cn";

export { BreadcrumbSchema, ClubTripSchema, FaqSchema, OrganizationSchema, ServiceSchema, TripSchema, nodeText } from "./StructuredData";
export { default as WaitlistCTA } from "./WaitlistCTA";
export { cellGridClass, cellSpanClass } from "./cell-grid";
export { default as WaitlistButton, WaitlistModal } from "./WaitlistModal";
export { default as WaitlistShare } from "./WaitlistShare";
export { default as WaitlistFields } from "./WaitlistFields";
export { default as AttributionCapture } from "./AttributionCapture";
export { useWaitlistSignup } from "./useWaitlistSignup";
export { default as MobileJoinBar } from "./MobileJoinBar";
export { default as Todo } from "./Todo";
