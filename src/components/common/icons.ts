// Satu-satunya sumber ikon: Phosphor, gaya garis polos.
import * as P from '@phosphor-icons/react';
import { createElement } from 'react';

const make = (Base: P.Icon, base: P.IconWeight) => (props: P.IconProps) =>
  createElement(Base, { weight: base, 'aria-hidden': true, ...props });

export const AlertCircle = make(P.WarningCircleIcon, 'regular');
export const AlertTriangle = make(P.WarningIcon, 'regular');
export const ArrowLeft = make(P.ArrowLeftIcon, 'regular');
export const ArrowUpDown = make(P.ArrowsDownUpIcon, 'regular');
export const Bookmark = make(P.BookmarkSimpleIcon, 'regular');
export const CalendarDays = make(P.CalendarDotsIcon, 'regular');
export const Check = make(P.CheckIcon, 'bold');
export const CheckCircle2 = make(P.CheckCircleIcon, 'regular');
export const ChevronLeft = make(P.CaretLeftIcon, 'bold');
export const ChevronRight = make(P.CaretRightIcon, 'bold');
export const Compass = make(P.CompassIcon, 'regular');
export const Crown = make(P.CrownIcon, 'regular');
export const ExternalLink = make(P.ArrowSquareOutIcon, 'regular');
export const Eye = make(P.EyeIcon, 'regular');
export const FolderHeart = make(P.FolderStarIcon, 'regular');
export const FolderPlus = make(P.FolderPlusIcon, 'regular');
export const House = make(P.HouseIcon, 'regular');
export const ListVideo = make(P.QueueIcon, 'regular');
export const Lightbulb = make(P.LightbulbIcon, 'regular');
export const Loader2 = make(P.CircleNotchIcon, 'bold');
export const Lock = make(P.LockKeyIcon, 'regular');
export const LogIn = make(P.SignInIcon, 'regular');
export const LogOut = make(P.SignOutIcon, 'regular');
export const Mail = make(P.EnvelopeSimpleIcon, 'regular');
export const Moon = make(P.MoonIcon, 'regular');
export const Play = make(P.PlayIcon, 'fill');
export const Plus = make(P.PlusIcon, 'bold');
export const RefreshCw = make(P.ArrowsClockwiseIcon, 'regular');
export const Search = make(P.MagnifyingGlassIcon, 'regular');
export const SearchX = make(P.MagnifyingGlassMinusIcon, 'regular');
export const Send = make(P.PaperPlaneTiltIcon, 'regular');
export const Server = make(P.HardDrivesIcon, 'regular');
export const Shield = make(P.ShieldCheckIcon, 'regular');
export const ShieldOff = make(P.ShieldSlashIcon, 'regular');
export const Sparkles = make(P.SparkleIcon, 'regular');
export const Star = make(P.StarIcon, 'fill');
export const Sun = make(P.SunIcon, 'regular');
export const Trash2 = make(P.TrashIcon, 'regular');
export const Trophy = make(P.TrophyIcon, 'regular');
export const User = make(P.UserIcon, 'regular');
export const UserRound = make(P.UserCircleIcon, 'regular');
export const X = make(P.XIcon, 'bold');
