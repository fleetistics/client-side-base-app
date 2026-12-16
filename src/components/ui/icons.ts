import Bike from 'lucide-react-native/icons/bike';
import Fingerprint from 'lucide-react-native/icons/fingerprint-pattern';
import Landmark from 'lucide-react-native/icons/landmark';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Camera from 'lucide-react-native/icons/camera';
import CarFront from 'lucide-react-native/icons/car-front';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Copy from 'lucide-react-native/icons/copy';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Footprints from 'lucide-react-native/icons/footprints';
import Helicopter from 'lucide-react-native/icons/helicopter';
import House from 'lucide-react-native/icons/house';
import ImagePlus from 'lucide-react-native/icons/image-plus';
import Map from 'lucide-react-native/icons/map';
import MessageSquare from 'lucide-react-native/icons/message-square';
import Motorbike from 'lucide-react-native/icons/motorbike';
import Navigation from 'lucide-react-native/icons/navigation';
import PawPrint from 'lucide-react-native/icons/paw-print';
import QrCode from 'lucide-react-native/icons/qr-code';
import Sailboat from 'lucide-react-native/icons/sailboat';
import Scooter from 'lucide-react-native/icons/scooter';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Tractor from 'lucide-react-native/icons/tractor';
import Pencil from 'lucide-react-native/icons/pencil';
import Trash2 from 'lucide-react-native/icons/trash';
import Truck from 'lucide-react-native/icons/truck';
import VenetianMask from 'lucide-react-native/icons/venetian-mask';
import Users from 'lucide-react-native/icons/users';
import Video from 'lucide-react-native/icons/video';
import X from 'lucide-react-native/icons/x';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import Share2 from 'lucide-react-native/icons/share-2';
import CircleUser from 'lucide-react-native/icons/circle-user';
import FileText from 'lucide-react-native/icons/file-text';
import Globe from 'lucide-react-native/icons/globe';
import Lock from 'lucide-react-native/icons/lock';
import LogOut from 'lucide-react-native/icons/log-out';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Plus from 'lucide-react-native/icons/plus';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Phone from 'lucide-react-native/icons/phone';
import Settings from 'lucide-react-native/icons/settings';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import MapPin from 'lucide-react-native/icons/map-pin';
import Search from 'lucide-react-native/icons/search';
import Star from 'lucide-react-native/icons/star';
import Crosshair from 'lucide-react-native/icons/crosshair';
import Mail from 'lucide-react-native/icons/mail';
import Tag from 'lucide-react-native/icons/tag';
import Triangle from 'lucide-react-native/icons/triangle';
import Flag from 'lucide-react-native/icons/flag';
import Hash from 'lucide-react-native/icons/hash';
import User from 'lucide-react-native/icons/user';
import type { LucideIcon } from 'lucide-react-native';
import { cssInterop } from 'nativewind';

function iconWithClassName(icon: LucideIcon) {
  cssInterop(icon, {
    className: {
      target: 'style',
      nativeStyleToProp: {
        color: true,
        opacity: true,
      },
    },
  });
}

[Flag, Hash, User, Fingerprint, Landmark, Crosshair, Mail, Tag, Triangle, ChevronUp, MapPin, Search, Star, TriangleAlert, Share2, Phone, CircleUser, FileText, Globe, Lock, LogOut, MessageCircle, Plus, RefreshCw, Settings, Bike, CalendarDays, Camera, CarFront, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock, Copy, Eye, EyeOff, Footprints, Helicopter, House, ImagePlus, Map, MessageSquare, Motorbike, Navigation, Pencil, PawPrint, QrCode, Sailboat, Scooter, ShieldCheck, Tractor, Trash2, Truck, Users, VenetianMask, Video, X].forEach(
  iconWithClassName
);

export { Flag, Hash, User, Fingerprint, Landmark, Crosshair, Mail, Tag, Triangle, ChevronUp, MapPin, Search, Star, TriangleAlert, Share2, Phone, CircleUser, FileText, Globe, Lock, LogOut, MessageCircle, Plus, RefreshCw, Settings, Bike, CalendarDays, Camera, CarFront, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock, Copy, Eye, EyeOff, Footprints, Helicopter, House, ImagePlus, Map, MessageSquare, Motorbike, Navigation, Pencil, PawPrint, QrCode, Sailboat, Scooter, ShieldCheck, Tractor, Trash2, Truck, Users, VenetianMask, Video, X };
export type { LucideIcon };
