// Satu-satunya sumber ikon: Phosphor, gaya duotone yang lembut.
import * as P from '@phosphor-icons/react';
import { createElement } from 'react';

const make = (Base: P.Icon, base: P.IconWeight) => (props: P.IconProps) =>
  createElement(Base, { weight: base, 'aria-hidden': true, ...props });

export const AlertCircle = make(P.WarningCircleIcon, 'duotone');
export const AlertTriangle = make(P.WarningIcon, 'duotone');
export const ArrowLeft = make(P.ArrowLeftIcon, 'duotone');
export const ArrowUpDown = make(P.ArrowsDownUpIcon, 'regular');
export const Bookmark = make(P.BookmarkSimpleIcon, 'duotone');
export const CalendarDays = make(P.CalendarDotsIcon, 'duotone');
export const Check = make(P.CheckIcon, 'bold');
export const CheckCircle2 = make(P.CheckCircleIcon, 'duotone');
export const ChevronLeft = make(P.CaretLeftIcon, 'bold');
export const ChevronRight = make(P.CaretRightIcon, 'bold');
export const Compass = make(P.CompassIcon, 'duotone');
export const Crown = make(P.CrownIcon, 'duotone');
export const ExternalLink = make(P.ArrowSquareOutIcon, 'duotone');
export const Eye = make(P.EyeIcon, 'duotone');
export const FolderHeart = make(P.FolderStarIcon, 'duotone');
export const FolderPlus = make(P.FolderPlusIcon, 'duotone');
export const House = make(P.HouseIcon, 'duotone');
export const ListVideo = make(P.QueueIcon, 'duotone');
export const Lightbulb = make(P.LightbulbIcon, 'duotone');
export const Loader2 = make(P.CircleNotchIcon, 'bold');
export const Lock = make(P.LockKeyIcon, 'duotone');
export const LogIn = make(P.SignInIcon, 'regular');
export const LogOut = make(P.SignOutIcon, 'regular');
export const Mail = make(P.EnvelopeSimpleIcon, 'duotone');
export const Moon = make(P.MoonIcon, 'duotone');
export const Play = make(P.PlayIcon, 'fill');
export const Plus = make(P.PlusIcon, 'bold');
export const RefreshCw = make(P.ArrowsClockwiseIcon, 'regular');
export const Search = make(P.MagnifyingGlassIcon, 'regular');
export const SearchX = make(P.MagnifyingGlassMinusIcon, 'duotone');
export const Send = make(P.PaperPlaneTiltIcon, 'duotone');
export const Server = make(P.HardDrivesIcon, 'duotone');
export const Shield = make(P.ShieldCheckIcon, 'duotone');
export const ShieldOff = make(P.ShieldSlashIcon, 'duotone');
export const Sparkles = make(P.SparkleIcon, 'duotone');
export const Star = make(P.StarIcon, 'fill');
export const Sun = make(P.SunIcon, 'duotone');
export const Trash2 = make(P.TrashIcon, 'duotone');
export const Trophy = make(P.TrophyIcon, 'duotone');
export const User = make(P.UserIcon, 'duotone');
export const UserRound = make(P.UserCircleIcon, 'duotone');
export const X = make(P.XIcon, 'bold');
