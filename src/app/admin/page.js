"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import {
  exportTransactionsToExcel,
  exportSchedulesToExcel,
  exportMoviesToExcel,
  exportCinemasToExcel,
  exportUsersToExcel,
  exportScanLogsToExcel,
  exportAuditLogsToExcel,
} from "@/lib/excel-export";
import { CinemaSeatVisual } from "@/components/CinemaSeat";
import { AdminPromosTab } from "@/components/AdminPromosTab";
import { AdminPaymentsTab } from "@/components/AdminPaymentsTab";
import { AdminBrandTab } from "@/components/AdminBrandTab";
import AdminPosTab from "@/components/AdminPosTab";
import { convertToWebpFile } from "@/lib/webp-upload";
import { QuickScheduleModal } from "@/components/QuickScheduleModal";
import { RichTextEditor } from "@/components/RichTextEditor";
import { AdminPricingTab } from "@/components/AdminPricingTab";
import AdminFloorLayoutTab from "@/components/AdminFloorLayoutTab";
import AdminMonitoringTab from "@/components/AdminMonitoringTab";
import PaginationBar from "@/components/PaginationBar";
import { BRAND, BRAND_SLUG, BRAND_CSS_VARS } from "@/lib/brand";

const BRAND_EXPORT_NAME = BRAND_SLUG.charAt(0).toUpperCase() + BRAND_SLUG.slice(1);

function parseTimeToMinutes(t) {
  if (!t) return 0;
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

function addMinutesToTime(timeStr, minutesToAdd) {
  const [h, m] = timeStr.slice(0, 5).split(":").map(Number);
  const total = h * 60 + m + minutesToAdd;
  const newH = Math.floor(total / 60) % 24;
  const newM = total % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

function minutesToTimeStr(totalMinutes) {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function IconCalendar({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function IconReceipt({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z" />
      <line x1="8" y1="7" x2="16" y2="7" />
      <line x1="8" y1="11" x2="16" y2="11" />
      <line x1="8" y1="15" x2="12" y2="15" />
    </svg>
  );
}

function IconBuilding({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <line x1="9" y1="22" x2="9" y2="18" />
      <line x1="15" y1="22" x2="15" y2="18" />
      <line x1="9" y1="18" x2="15" y2="18" />
      <line x1="8" y1="6" x2="10" y2="6" />
      <line x1="14" y1="6" x2="16" y2="6" />
      <line x1="8" y1="10" x2="10" y2="10" />
      <line x1="14" y1="10" x2="16" y2="10" />
      <line x1="8" y1="14" x2="10" y2="14" />
      <line x1="14" y1="14" x2="16" y2="14" />
    </svg>
  );
}

function IconFilm({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="2.5" />
      <line x1="7" y1="2" x2="7" y2="22" />
      <line x1="17" y1="2" x2="17" y2="22" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <line x1="2" y1="7" x2="7" y2="7" />
      <line x1="2" y1="17" x2="7" y2="17" />
      <line x1="17" y1="7" x2="22" y2="7" />
      <line x1="17" y1="17" x2="22" y2="17" />
    </svg>
  );
}

function IconArmchair({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3" />
      <path d="M3 11v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z" />
      <line x1="6" y1="18" x2="6" y2="21" />
      <line x1="18" y1="18" x2="18" y2="21" />
    </svg>
  );
}

function IconUsers({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconBarcode({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5v14" />
      <path d="M8 5v14" />
      <path d="M12 5v14" />
      <path d="M17 5v14" />
      <path d="M21 5v14" />
      <path d="M5 5v14" />
      <path d="M15 5v14" />
    </svg>
  );
}

function IconClipboard({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="13" y2="16" />
    </svg>
  );
}

function IconRefresh({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

function IconSearch({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function IconDownload({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function IconPlus({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function IconTrash({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
}

function IconEdit({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function IconChevronLeft({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function IconChevronRight({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function IconClose({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function IconMenu({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function IconExternal({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function IconLogout({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function IconClapper({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
      <path d="M2 8h20" />
      <path d="M6 4l2 4" />
      <path d="M11 4l2 4" />
      <path d="M16 4l2 4" />
    </svg>
  );
}

function IconCheck({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconAlert({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function IconDashboard({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconBell({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function IconArrowUp({ className = "w-3 h-3" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="19" x2="12" y2="5" />
      <polyline points="5 12 12 5 19 12" />
    </svg>
  );
}

function IconActivity({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function IconShield({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}


const EMPTY_DASHBOARD_DATA = {
  metrics: {
    totalCinemas: 0,
    totalStudios: 0,
    totalSeats: 0,
    totalMovies: 0,
    nowShowingCount: 0,
    advanceCount: 0,
    totalSchedules: 0,
    totalUsers: 0,
    totalBookings: 0,
    paidBookings: 0,
    refundedBookings: 0,
    todayRefunded: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    totalTicketsSold: 0,
    todayTicketsSold: 0,
    checkedInCount: 0,
    availableStockAll: 0,
    availableStockToday: 0,
  },
  analytics: { daily90: [] },
  salesTrend: { hourlyToday: [], hourlyAll: [], monthly: [], yearly: [] },
  topProducts: [],
  topBuyers: [],
  cinemas: [],
  movies: [],
  studios: [],
  schedules: [],
  users: [],
  recentBookings: [],
  auditLogs: [],
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Responsive sidebar drawer state
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Dashboard Data State (initialized with empty schema so charts & layout render immediately on refresh)
  const [dashboardData, setDashboardData] = useState(EMPTY_DASHBOARD_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Navigation Tabs: dashboard, schedules, transactions, movies, scanner, studios, users, audit
  const [activeTab, setActiveTab] = useState("dashboard");
  const [analyticsPeriod, setAnalyticsPeriod] = useState("3_MONTHS");
  const [salesFreq, setSalesFreq] = useState("YEARLY");
  const [globalSearch, setGlobalSearch] = useState("");

  // Timetable State
  const [selectedDate, setSelectedDate] = useState("");
  const [timetableMode, setTimetableMode] = useState("grid"); // "grid" or "table"
  const [selectedStudioTab, setSelectedStudioTab] = useState("FIRST"); // active studio tab ("FIRST", studio id, or "ALL")
  const [draggedMovie, setDraggedMovie] = useState(null);
  const [draggedSchedule, setDraggedSchedule] = useState(null);
  const [dragRepeatDays, setDragRepeatDays] = useState(1);
  const [quickScheduleMovie, setQuickScheduleMovie] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [toast, setToast] = useState(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    movieId: "",
    studioId: "",
    showDate: "",
    startTime: "12:00",
    endTime: "14:15",
    basePrice: 40000,
    repeatDays: 1,
  });
  const [collisionWarning, setCollisionWarning] = useState(null);
  const [isSubmittingSchedule, setIsSubmittingSchedule] = useState(false);
  const [isCopyingWeek, setIsCopyingWeek] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState(null);

  // Cinema Selection & Management State (Admin & Branch Scoping)
  const [selectedCinemaId, setSelectedCinemaId] = useState("ALL");
  const [cinemaModalOpen, setCinemaModalOpen] = useState(false);
  const [cinemaForm, setCinemaForm] = useState({ name: "", city: "JABODETABEK", address: "" });
  const [isSubmittingCinema, setIsSubmittingCinema] = useState(false);

  // Movie Management State (Admin Only)
  const [movieModalOpen, setMovieModalOpen] = useState(false);
  const [editingMovieId, setEditingMovieId] = useState(null);
  const [movieForm, setMovieForm] = useState({
    title: "",
    genre: "",
    durationMinutes: 120,
    ageRating: "13+",
    releaseDate: "",
    status: "NOW_SHOWING",
    badgeFormat: `${BRAND.brandName} Regular`,
    basePrice: 35000,
    posterSrc: "",
    posterDataUrl: "",
    synopsis: "",
    trailerUrl: "",
  });
  const [isSubmittingMovie, setIsSubmittingMovie] = useState(false);

  // Studio & Seat Map Builder State
  const [studioBranchId, setStudioBranchId] = useState("NONE");
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioForm, setStudioForm] = useState({
    name: "",
    studioType: "REGULAR",
    rowsCount: 8,
    colsCount: 8,
  });
  const [isSubmittingStudio, setIsSubmittingStudio] = useState(false);
  const [activeDetailStudio, setActiveDetailStudio] = useState(null);
  const [seatMapLoading, setSeatMapLoading] = useState(false);
  const [seatMapSeats, setSeatMapSeats] = useState([]);
  const [seatBrush, setSeatBrush] = useState("STANDARD"); // STANDARD, VIP, SWEETBOX, AISLE
  const [seatGridRows, setSeatGridRows] = useState(8);
  const [seatGridCols, setSeatGridCols] = useState(8);
  const [isSavingSeats, setIsSavingSeats] = useState(false);

  // Filter & Search & Pagination (20 rows per page)
  const PAGE_SIZE = 20;
  const [movieFilter, setMovieFilter] = useState("ALL");
  const [movieSearch, setMovieSearch] = useState("");
  const [moviePage, setMoviePage] = useState(1);
  const [schedulePage, setSchedulePage] = useState(1);
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");

  // Server-paginated Users & Audit Log state
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({ page: 1, limit: 20, totalCount: 0, totalPages: 1 });
  const [usersRoleCounts, setUsersRoleCounts] = useState({ ALL: 0, ADMIN: 0, OFFICER: 0, KASIR: 0, USER: 0 });

  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const [auditActionFilter, setAuditActionFilter] = useState("ALL");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditPagination, setAuditPagination] = useState({ page: 1, limit: 20, totalCount: 0, totalPages: 1 });

  // User Management Modal State (Admin -> All Users/Staff, Admin Cabang -> Kasir)
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [userForm, setUserForm] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    role: "OFFICER",
    cinemaId: "",
  });
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);

  // Scanner State
  const [ticketInput, setTicketInput] = useState("");
  const [scannerLoading, setScannerLoading] = useState(false);
  const [verifiedTicket, setVerifiedTicket] = useState(null);
  const [scannerMessage, setScannerMessage] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  // Transactions Report State & Date Range Filters
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [txPage, setTxPage] = useState(1);
  const [txPagination, setTxPagination] = useState({ page: 1, limit: 20, totalCount: 0, totalPages: 1 });
  const [transactionsMeta, setTransactionsMeta] = useState({
    totalCount: 0,
    totalRevenue: 0,
    totalTickets: 0,
    paidCount: 0,
    pendingCount: 0,
    cancelledCount: 0,
  });
  const [txFilterPreset, setTxFilterPreset] = useState("30_DAYS"); // TODAY, 7_DAYS, 30_DAYS, THIS_MONTH, CUSTOM
  const [txStartDate, setTxStartDate] = useState("");
  const [txEndDate, setTxEndDate] = useState("");
  const [txStatusFilter, setTxStatusFilter] = useState("ALL");
  const [txCinemaFilter, setTxCinemaFilter] = useState("ALL");
  const [txSearch, setTxSearch] = useState("");
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const isAdmin = currentUser?.role === "ADMIN";
  const isCinemaOfficer = currentUser?.role === "OFFICER";
  const isOutletStaff = currentUser?.role === "KASIR";

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const validStaffRoles = ["ADMIN", "OFFICER", "KASIR"];
          if (validStaffRoles.includes(parsed.role)) {
            setCurrentUser(parsed);
          } else {
            router.push("/login?next=/admin");
          }
        } catch {
          router.push("/login?next=/admin");
        }
      } else {
        router.push("/login?next=/admin");
      }
      setAuthChecking(false);
    }
  }, [router]);

  useEffect(() => {
    const today = new Date();
    setSelectedDate(today.toISOString().split("T")[0]);
    const d = new Date();
    d.setDate(d.getDate() - 30);
    setTxStartDate(d.toISOString().split("T")[0]);
    setTxEndDate(today.toISOString().split("T")[0]);
  }, []);

  const handleUnauthorized = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("cinepolos_user");
      localStorage.removeItem("mtixx_user");
      localStorage.removeItem("cinepolos_admin_user");
    }
    setCurrentUser(null);
    router.replace("/login?next=/admin");
  };

  const fetchDashboardData = async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || "Gagal memuat data.");
      }
      const raw = result.data || {};
      const rm = raw.metrics || {};
      const venuesList =
        Array.isArray(raw.venues) && raw.venues.length > 0
          ? raw.venues
          : raw.venue
            ? [raw.venue]
            : (raw.cinemas || []);
      const spacesList = (raw.spaces || raw.movies || []).map((sp) => ({
        ...sp,
        genre: sp.category || sp.genre || "Hot Desk",
        age_rating: sp.capacity_label || sp.age_rating || "1 Orang",
        synopsis: sp.description || sp.synopsis || "",
        status: sp.status === "AVAILABLE" ? "NOW_SHOWING" : sp.status === "COMING_SOON" ? "ADVANCE" : sp.status,
        schedule_count: sp.slot_count ?? sp.schedule_count ?? 0,
      }));
      const roomsList = (raw.rooms || raw.studios || []).map((r) => ({
        ...r,
        studio_type: r.room_type || r.studio_type || "OPEN_DESK",
        cinema_id: r.venue_id || r.cinema_id || 1,
        cinema_name: r.venue_name || r.cinema_name || "Studyholic Hub SCBD",
        cinema_city: r.venue_city || r.cinema_city || "JAKARTA",
      }));
      const slotsList = (raw.slots || raw.schedules || []).map((sl) => ({
        ...sl,
        movie_id: sl.space_id || sl.movie_id,
        studio_id: sl.room_id || sl.studio_id,
        show_date: sl.slot_date || sl.show_date,
        movie_title: sl.space_title || sl.movie_title,
        studio_name: sl.room_name || sl.studio_name,
        studio_type: sl.room_type || sl.studio_type,
        cinema_id: sl.venue_id || sl.cinema_id || 1,
        cinema_name: sl.venue_name || sl.cinema_name || "Studyholic Hub SCBD",
      }));

      setDashboardData({
        ...raw,
        metrics: {
          ...rm,
          totalCinemas: rm.totalVenues ?? rm.totalCinemas ?? 1,
          totalStudios: rm.totalRooms ?? rm.totalStudios ?? roomsList.length,
          totalSeats: rm.totalDesks ?? rm.totalSeats ?? 0,
          totalMovies: rm.totalSpaces ?? rm.totalMovies ?? spacesList.length,
          nowShowingCount: rm.availableSpaceCount ?? rm.nowShowingCount ?? 0,
          advanceCount: rm.comingSoonCount ?? rm.advanceCount ?? 0,
          totalSchedules: rm.totalSlots ?? rm.totalSchedules ?? slotsList.length,
          totalTicketsSold: rm.totalDesksBooked ?? rm.totalTicketsSold ?? 0,
          todayTicketsSold: rm.todayDesksBooked ?? rm.todayTicketsSold ?? 0,
        },
        cinemas: venuesList,
        movies: spacesList,
        studios: roomsList,
        schedules: slotsList,
      });
    } catch (err) {
      if (!silent) setErrorMessage(err.message || "Gagal terhubung ke database.");
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authChecking || !currentUser) return;
    fetchDashboardData();

    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchDashboardData({ silent: true });
      }
    }, 15000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        fetchDashboardData({ silent: true });
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [authChecking, currentUser]);

  const fetchTransactions = async (pageOverride = txPage) => {
    setTransactionsLoading(true);
    try {
      const params = new URLSearchParams();
      if (txStartDate) params.set("startDate", txStartDate);
      if (txEndDate) params.set("endDate", txEndDate);

      const effectiveCinema = isCinemaOfficer && currentUser?.cinemaId
        ? currentUser.cinemaId
        : txCinemaFilter;
      if (effectiveCinema && effectiveCinema !== "ALL") params.set("cinemaId", effectiveCinema);
      if (txStatusFilter && txStatusFilter !== "ALL") params.set("status", txStatusFilter);
      if (txSearch && txSearch.trim()) params.set("search", txSearch.trim());
      params.set("page", String(pageOverride));
      params.set("limit", String(PAGE_SIZE));

      const res = await fetch(`/api/admin/transactions?${params.toString()}`);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const json = await res.json();
      if (json.success) {
        setTransactions(json.transactions || []);
        setTransactionsMeta(json.meta || {
          totalCount: 0,
          totalRevenue: 0,
          totalTickets: 0,
          paidCount: 0,
          pendingCount: 0,
          cancelledCount: 0,
        });
        setTxPagination(
          json.pagination || {
            page: pageOverride,
            limit: PAGE_SIZE,
            totalCount: json.meta?.totalCount || 0,
            totalPages: Math.max(1, Math.ceil((json.meta?.totalCount || 0) / PAGE_SIZE)),
          }
        );
      }
    } catch (err) {
      console.error("fetchTransactions error:", err);
    } finally {
      setTransactionsLoading(false);
    }
  };

  useEffect(() => {
    setTxPage(1);
  }, [txStartDate, txEndDate, txStatusFilter, txCinemaFilter, txSearch]);

  useEffect(() => {
    if (activeTab === "transactions" && !authChecking && currentUser) {
      fetchTransactions(txPage);
    }
  }, [activeTab, txPage, txStartDate, txEndDate, txStatusFilter, txCinemaFilter, txSearch, authChecking, currentUser]);

  const fetchUsers = async (pageOverride = usersPage) => {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pageOverride),
        limit: String(PAGE_SIZE),
        role: isCinemaOfficer ? "KASIR" : userRoleFilter,
        creatorRole: currentUser?.role || "",
      });
      if (currentUser?.cinemaId) params.set("creatorCinemaId", String(currentUser.cinemaId));

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const json = await res.json();
      if (json.success) {
        setUsersList(json.users || []);
        if (json.roleCounts) setUsersRoleCounts(json.roleCounts);
        setUsersPagination(
          json.pagination || { page: pageOverride, limit: PAGE_SIZE, totalCount: 0, totalPages: 1 }
        );
      }
    } catch (err) {
      console.error("fetchUsers error:", err);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    setUsersPage(1);
  }, [userRoleFilter]);

  useEffect(() => {
    if (activeTab === "users" && !authChecking && currentUser && (isAdmin || isCinemaOfficer)) {
      fetchUsers(usersPage);
    }
  }, [activeTab, usersPage, userRoleFilter, authChecking, currentUser]);

  const fetchAuditLogs = async (pageOverride = auditPage) => {
    setAuditLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pageOverride),
        limit: String(PAGE_SIZE),
        actionType: auditActionFilter,
        creatorRole: currentUser?.role || "",
      });
      if (auditSearch.trim()) params.set("search", auditSearch.trim());
      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const json = await res.json();
      if (json.success) {
        setAuditLogs(json.auditLogs || []);
        setAuditPagination(
          json.pagination || { page: pageOverride, limit: PAGE_SIZE, totalCount: 0, totalPages: 1 }
        );
      }
    } catch (err) {
      console.error("fetchAuditLogs error:", err);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    setAuditPage(1);
  }, [auditActionFilter, auditSearch]);

  useEffect(() => {
    if (activeTab === "audit" && !authChecking && currentUser && isAdmin) {
      fetchAuditLogs(auditPage);
    }
  }, [activeTab, auditPage, auditActionFilter, auditSearch, authChecking, currentUser]);

  const handleExportAuditLogs = async () => {
    try {
      const params = new URLSearchParams({
        export: "1",
        actionType: auditActionFilter,
      });
      if (auditSearch.trim()) params.set("search", auditSearch.trim());
      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      const json = await res.json();
      const logs = json.success ? json.auditLogs || [] : auditLogs;
      if (logs.length === 0) {
        showToast("warning", "Data Kosong", "Tidak ada data audit log sesuai filter saat ini untuk diekspor.");
        return;
      }
      const actionLabels = {
        ALL: "Semua Aksi",
        INSERT: "INSERT (Tambah)",
        UPDATE: "UPDATE (Ubah)",
        DELETE: "DELETE (Hapus)",
        OTHER: "Aksi Lainnya",
      };
      const filename = `Audit_Log_${BRAND_EXPORT_NAME}.xlsx`;
      const success = await exportAuditLogsToExcel(logs, {
        filename,
        actionFilter: actionLabels[auditActionFilter] || auditActionFilter,
        searchQuery: auditSearch.trim(),
        exportedBy: currentUser?.fullName || currentUser?.name || "Admin",
      });
      if (success) {
        showToast("success", "Ekspor Berhasil", `${logs.length} baris audit log berhasil diunduh ke Excel.`);
      }
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    }
  };

  const handleApplyTxPreset = (preset) => {
    setTxFilterPreset(preset);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (preset === "TODAY") {
      setTxStartDate(todayStr);
      setTxEndDate(todayStr);
    } else if (preset === "7_DAYS") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setTxStartDate(d.toISOString().split("T")[0]);
      setTxEndDate(todayStr);
    } else if (preset === "30_DAYS") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setTxStartDate(d.toISOString().split("T")[0]);
      setTxEndDate(todayStr);
    } else if (preset === "THIS_MONTH") {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setTxStartDate(firstDay.toISOString().split("T")[0]);
      setTxEndDate(todayStr);
    }
  };

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const params = new URLSearchParams({ export: "1" });
      if (txStartDate) params.set("startDate", txStartDate);
      if (txEndDate) params.set("endDate", txEndDate);
      const effectiveCinema = isCinemaOfficer && currentUser?.cinemaId
        ? currentUser.cinemaId
        : txCinemaFilter;
      if (effectiveCinema && effectiveCinema !== "ALL") params.set("cinemaId", effectiveCinema);
      if (txStatusFilter && txStatusFilter !== "ALL") params.set("status", txStatusFilter);
      if (txSearch && txSearch.trim()) params.set("search", txSearch.trim());

      const res = await fetch(`/api/admin/transactions?${params.toString()}`);
      const json = await res.json();
      const allRows = json.success ? json.transactions || [] : transactions;

      const cinemaObj = dashboardData?.cinemas?.find((c) => String(c.id) === String(txCinemaFilter));
      const cinemaLabel = isCinemaOfficer
        ? currentUser?.cinemaName || "Cabang Petugas"
        : cinemaObj
          ? cinemaObj.name
          : "Semua Bioskop";

      const filename = `Laporan_Transaksi_${BRAND_EXPORT_NAME}_${txStartDate}_sd_${txEndDate}.xlsx`;
      const statusLabelMap = {
        ALL: "Semua Status",
        PAID: "Lunas (PAID)",
        PENDING: "Menunggu (PENDING)",
        CANCELLED: "Batal / Expired",
      };
      const success = await exportTransactionsToExcel(allRows, {
        filename,
        cinemaName: cinemaLabel,
        dateRange: `${txStartDate} s/d ${txEndDate}`,
        statusFilter: statusLabelMap[txStatusFilter] || txStatusFilter,
        searchQuery: txSearch.trim(),
        exportedBy: currentUser?.fullName || currentUser?.name || "Admin",
        meta: json.meta || transactionsMeta,
      });
      if (success) {
        showToast("success", "Ekspor Berhasil", `${allRows.length} baris transaksi berhasil diunduh ke Excel.`);
      } else {
        showToast("warning", "Data Kosong", "Tidak ada transaksi pada filter ini untuk diekspor.");
      }
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportSchedules = async () => {
    try {
      const cinemaObj = dashboardData?.cinemas?.find((c) => String(c.id) === String(selectedCinemaId));
      const cinemaLabel =
        isCinemaOfficer && currentUser?.cinemaName
          ? currentUser.cinemaName
          : selectedCinemaId === "ALL"
            ? "Semua Bioskop"
            : cinemaObj
              ? cinemaObj.name
              : BRAND.brandName;
      const filename = `Jadwal_Tayang_${BRAND_EXPORT_NAME}_${selectedDate || "Semua"}.xlsx`;
      const success = await exportSchedulesToExcel(daySchedules, {
        filename,
        cinemaName: cinemaLabel,
        date: selectedDate,
        exportedBy: currentUser?.fullName || currentUser?.name || "Admin",
      });
      if (success) {
        showToast("success", "Ekspor Berhasil", `${daySchedules.length} sesi tayang berhasil diunduh ke Excel.`);
      } else {
        showToast("warning", "Data Kosong", "Tidak ada jadwal tayang pada tanggal/cabang ini untuk diekspor.");
      }
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    }
  };

  const handleExportMovies = async () => {
    try {
      const movies = filteredMovies;
      if (movies.length === 0) {
        showToast("warning", "Data Kosong", "Tidak ada film sesuai filter saat ini untuk diekspor.");
        return;
      }
      const statusLabel =
        movieFilter === "ALL"
          ? "Semua Status"
          : movieFilter === "NOW_SHOWING"
            ? "Sedang Tayang"
            : "Advance Ticket";
      const filename = `Katalog_Film_${BRAND_EXPORT_NAME}.xlsx`;
      const success = await exportMoviesToExcel(movies, {
        filename,
        statusFilter: statusLabel,
        searchQuery: movieSearch.trim(),
        exportedBy: currentUser?.fullName || currentUser?.name || "Admin",
      });
      if (success) {
        showToast("success", "Ekspor Berhasil", `${movies.length} judul film sesuai filter berhasil diunduh ke Excel.`);
      }
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    }
  };

  const handleExportCinemas = async () => {
    try {
      const cinemas = dashboardData?.cinemas || [];
      const filename = `Direktori_Bioskop_Studio_${BRAND_EXPORT_NAME}.xlsx`;
      const success = await exportCinemasToExcel(cinemas, {
        filename,
        studios: dashboardData?.studios || [],
        exportedBy: currentUser?.fullName || currentUser?.name || "Admin",
      });
      if (success) {
        showToast("success", "Ekspor Berhasil", `${cinemas.length} lokasi coworking berhasil diunduh ke Excel.`);
      } else {
        showToast("warning", "Data Kosong", "Belum ada data lokasi untuk diekspor.");
      }
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    }
  };

  const handleExportUsers = async () => {
    try {
      const effectiveRole = isCinemaOfficer ? "KASIR" : userRoleFilter;
      const params = new URLSearchParams({
        export: "1",
        role: effectiveRole,
        creatorRole: currentUser?.role || "",
      });
      if (currentUser?.cinemaId) params.set("creatorCinemaId", String(currentUser.cinemaId));
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const json = await res.json();
      const users = json.success ? json.users || [] : usersList;
      if (users.length === 0) {
        showToast("warning", "Data Kosong", "Tidak ada data pengguna sesuai filter role saat ini.");
        return;
      }
      const roleLabels = {
        ALL: "Semua Role",
        ADMIN: "Admin Pusat",
        OFFICER: "Admin Cabang",
        KASIR: isCinemaOfficer ? `Kasir (${currentUser?.cinemaName || "Cabang"})` : "Kasir",
        USER: "Member",
      };
      const filename = `Data_Pengguna_${BRAND_EXPORT_NAME}.xlsx`;
      const success = await exportUsersToExcel(users, {
        filename,
        roleFilterLabel: roleLabels[effectiveRole] || effectiveRole,
        exportedBy: currentUser?.fullName || currentUser?.name || "Admin",
      });
      if (success) {
        showToast("success", "Ekspor Berhasil", `${users.length} data pengguna berhasil diunduh ke Excel.`);
      }
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    }
  };

  const handleExportScanLogs = async () => {
    try {
      const logs = verifiedTicket?.booking
        ? [
            {
              scanned_at: new Date().toISOString(),
              booking_code: verifiedTicket.booking.booking_code,
              movie_title: verifiedTicket.booking.movie_title,
              cinema_name: verifiedTicket.booking.cinema_name || BRAND.brandName,
              studio_name: verifiedTicket.booking.studio_name,
              seats: (verifiedTicket.seats || []).map((s) => `${s.row_label}${s.seat_number}`).join(", "),
              customer_name: verifiedTicket.booking.customer_name,
              status: verifiedTicket.seats?.every((s) => s.seat_status === "CHECKED_IN")
                ? "SUDAH CHECK-IN"
                : "TERVERIFIKASI",
              scanned_by: currentUser?.fullName || currentUser?.name || "Petugas Gate Scanner",
            },
          ]
        : [];
      if (logs.length === 0) {
        let sourceTx = transactions.filter((t) => t.booking_status === "PAID");
        if (sourceTx.length === 0) {
          const params = new URLSearchParams({ status: "PAID", export: "1" });
          if ((isCinemaOfficer || isOutletStaff) && currentUser?.cinemaId) {
            params.set("cinemaId", String(currentUser.cinemaId));
          }
          const res = await fetch(`/api/admin/transactions?${params.toString()}`);
          const json = await res.json();
          if (json.success && Array.isArray(json.transactions)) {
            sourceTx = json.transactions;
          }
        }
        const verified = sourceTx.slice(0, 100).map((t) => ({
          scanned_at: t.created_at || t.paid_at_formatted || t.created_at_formatted,
          booking_code: t.booking_code,
          movie_title: t.movie_title,
          cinema_name: t.cinema_name,
          studio_name: t.studio_name,
          seats: t.seats_booked,
          customer_name: t.customer_name,
          status: "SUDAH CHECK-IN / LUNAS",
          scanned_by: currentUser?.fullName || currentUser?.name || "Petugas Gate Scanner",
        }));
        if (verified.length === 0) {
          showToast("info", "Data Kosong", "Belum ada log validasi tiket untuk diekspor.");
          return;
        }
        await exportScanLogsToExcel(verified, {
          filename: `Log_Validasi_Tiket_${BRAND_EXPORT_NAME}.xlsx`,
          cinemaName: currentUser?.cinemaName || "Semua Bioskop",
          exportedBy: currentUser?.fullName || currentUser?.name || "Petugas Gate Scanner",
        });
        showToast("success", "Ekspor Berhasil", `${verified.length} log verifikasi tiket berhasil diunduh ke Excel.`);
        return;
      }
      await exportScanLogsToExcel(logs, {
        filename: `Log_Validasi_Tiket_${BRAND_EXPORT_NAME}.xlsx`,
        cinemaName: currentUser?.cinemaName || "Semua Bioskop",
        exportedBy: currentUser?.fullName || currentUser?.name || "Petugas Gate Scanner",
      });
      showToast("success", "Ekspor Berhasil", "Log validasi tiket berhasil diunduh.");
    } catch (err) {
      showToast("error", "Gagal Ekspor", err.message);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (scheduleModalOpen) setScheduleModalOpen(false);
        if (sidebarOpen) setSidebarOpen(false);
        if (cinemaModalOpen) setCinemaModalOpen(false);
        if (movieModalOpen) setMovieModalOpen(false);
        if (studioModalOpen) setStudioModalOpen(false);
        setDeleteConfirmId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen, scheduleModalOpen, cinemaModalOpen, movieModalOpen, studioModalOpen]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4200);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showToast = (type, title, message) => {
    setToast({ id: Date.now(), type, title, message });
  };

  const handleLogout = () => {
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("cinepolos_user");
      localStorage.removeItem("mtixx_user");
    }
    router.push("/admin/login");
  };

  // Helper to normalize any date string or ISO timestamp to YYYY-MM-DD in local time
  const normalizeDateStr = (dateVal) => {
    if (!dateVal) return "";
    const str = String(dateVal).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    try {
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      }
    } catch {
      // Fallback
    }
    return str.slice(0, 10);
  };

  // Real-time Collision Detection Checker
  const checkCollision = (studioId, date, startTime, endTime, excludeScheduleId = null) => {
    if (!studioId || !date || !startTime || !endTime) {
      return { hasConflict: false };
    }

    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);

    if (startMin >= endMin) {
      return {
        hasConflict: true,
        error: "Jam selesai harus lebih akhir dari jam mulai.",
      };
    }

    if (!dashboardData?.schedules) return { hasConflict: false };

    const targetDate = normalizeDateStr(date);
    for (const s of dashboardData.schedules) {
      if (excludeScheduleId && Number(s.id) === Number(excludeScheduleId)) continue;
      const sDate = normalizeDateStr(s.show_date);
      if (Number(s.studio_id) === Number(studioId) && sDate === targetDate) {
        const sStart = parseTimeToMinutes(s.start_time);
        const sEnd = parseTimeToMinutes(s.end_time);

        // Overlap check formula: (startMin < sEnd) AND (endMin > sStart)
        if (startMin < sEnd && endMin > sStart) {
          return {
            hasConflict: true,
            conflicting: s,
            error: `Tabrakan jadwal: Studio ini sudah memiliki penayangan "${s.movie_title}" pada jam ${s.start_time.slice(0, 5)} - ${s.end_time.slice(0, 5)}. Pilih jam atau studio lain.`,
          };
        }
      }
    }

    return { hasConflict: false };
  };

  // Open Scheduler Modal (New Schedule)
  const openScheduleModal = (studioId = null, startTime = "12:00", movie = null) => {
    if (isAdmin && String(selectedCinemaId) === "ALL") {
      showToast("warning", "Pilih Cabang Bioskop", "Pilih cabang bioskop tertentu terlebih dahulu untuk menambah atau mengatur jadwal.");
      return;
    }
    setEditingScheduleId(null);
    const defaultStudio = studioId || (displayedStudios?.[0]?.id ?? dashboardData?.studios?.[0]?.id ?? 1);
    const selectedMovie = movie || dashboardData?.movies?.[0];
    const movieId = selectedMovie?.id || "";
    const duration = selectedMovie?.duration_minutes || 120;
    const endTime = addMinutesToTime(startTime, duration + 15);

    const studioObj = dashboardData?.studios?.find((st) => Number(st.id) === Number(defaultStudio));
    const defaultPrice =
      studioObj?.studio_type === "VIPOLOS" || studioObj?.studio_type === "PREMIERE"
        ? 100000
        : studioObj?.studio_type === "MACRO_POLOS" || studioObj?.studio_type === "IMAX"
          ? 75000
          : 40000;

    const activeDate = selectedDate || new Date().toISOString().split("T")[0];
    const form = {
      movieId,
      studioId: defaultStudio,
      showDate: activeDate,
      startTime,
      endTime,
      basePrice: defaultPrice,
      repeatDays: 1,
    };

    setScheduleForm(form);
    const check = checkCollision(defaultStudio, activeDate, startTime, endTime);
    setCollisionWarning(check.hasConflict ? check.error : null);
    setScheduleModalOpen(true);
  };

  // Open Edit Schedule Modal
  const openEditScheduleModal = (schedule) => {
    setEditingScheduleId(schedule.id);
    const sDate = normalizeDateStr(schedule.show_date) || selectedDate;
    const sStart = schedule.start_time?.slice(0, 5) || "12:00";
    const sEnd = schedule.end_time?.slice(0, 5) || "14:15";
    const form = {
      movieId: schedule.movie_id,
      studioId: schedule.studio_id,
      showDate: sDate,
      startTime: sStart,
      endTime: sEnd,
      basePrice: Number(schedule.base_price) || 40000,
      repeatDays: 1,
    };
    setScheduleForm(form);
    const check = checkCollision(form.studioId, form.showDate, form.startTime, form.endTime, schedule.id);
    setCollisionWarning(check.hasConflict ? check.error : null);
    setScheduleModalOpen(true);
  };

  // Update schedule form and validate collisions dynamically
  const updateScheduleForm = (field, value) => {
    const updated = { ...scheduleForm, [field]: value };

    // Auto-calculate end time if movie or start time changes
    if (field === "movieId" || field === "startTime") {
      const movie = dashboardData?.movies?.find((m) => Number(m.id) === Number(updated.movieId));
      const dur = movie?.duration_minutes || 120;
      if (updated.startTime) {
        updated.endTime = addMinutesToTime(updated.startTime, dur + 15);
      }
    }

    // Auto-adjust default price when studio changes (only on create mode)
    if (field === "studioId" && !editingScheduleId) {
      const studioObj = dashboardData?.studios?.find((st) => Number(st.id) === Number(value));
      updated.basePrice =
        studioObj?.studio_type === "VIPOLOS" || studioObj?.studio_type === "PREMIERE"
          ? 100000
          : studioObj?.studio_type === "MACRO_POLOS" || studioObj?.studio_type === "IMAX"
            ? 75000
            : 40000;
    }

    setScheduleForm(updated);
    const check = checkCollision(
      updated.studioId,
      updated.showDate,
      updated.startTime,
      updated.endTime,
      editingScheduleId
    );
    setCollisionWarning(check.hasConflict ? check.error : null);
  };

  // Handle Drag & Drop with Instant Real-Time Database Auto-Save (Zero Browser Alert)
  const handleDragStart = (movie) => {
    setDraggedMovie(movie);
    setDraggedSchedule(null);
  };

  const handleDropOnSlot = async (studioId, hourOrTimeStr, dropEvent = null) => {
    if (isScheduleReadOnly) return;
    const startTime =
      typeof hourOrTimeStr === "number"
        ? `${String(hourOrTimeStr).padStart(2, "0")}:00`
        : String(hourOrTimeStr).slice(0, 5);
    const targetDate = selectedDate || new Date().toISOString().split("T")[0];

    let activeMovie = draggedMovie;
    let activeSchedule = draggedSchedule;

    if (!activeMovie && !activeSchedule && dropEvent?.dataTransfer) {
      try {
        const raw = dropEvent.dataTransfer.getData("text/plain");
        if (raw && raw.startsWith("{")) {
          const parsed = JSON.parse(raw);
          if (parsed.type === "MOVIE") {
            activeMovie = dashboardData?.movies?.find((m) => Number(m.id) === Number(parsed.id)) || null;
          } else if (parsed.type === "SCHEDULE") {
            activeSchedule = dashboardData?.schedules?.find((s) => Number(s.id) === Number(parsed.id)) || null;
          }
        }
      } catch {
        // Ignore parse error
      }
    }

    // CASE 1: Dragging a new movie from the palette -> Auto-save directly to PostgreSQL
    if (activeMovie) {
      const movie = activeMovie;
      setDraggedMovie(null);
      const duration = movie.duration_minutes || 120;
      const endTime = addMinutesToTime(startTime, duration + 15);

      const studioObj = dashboardData?.studios?.find((st) => Number(st.id) === Number(studioId));
      const studioName = studioObj?.name || `Studio ${studioId}`;
      const defaultPrice =
        studioObj?.studio_type === "VIPOLOS" || studioObj?.studio_type === "PREMIERE"
          ? 100000
          : studioObj?.studio_type === "MACRO_POLOS" || studioObj?.studio_type === "IMAX"
            ? 75000
            : 40000;

      // 1. Live Collision Check: Prevent collision instantly without annoying alert
      const collision = checkCollision(studioId, targetDate, startTime, endTime);
      if (collision.hasConflict) {
        showToast("warning", "Tabrakan Jadwal", collision.error);
        return;
      }

      // 2. Optimistic UI update: appears on the timetable immediately
      const tempId = `temp-${Date.now()}`;
      const optimisticItem = {
        id: tempId,
        movie_id: movie.id,
        studio_id: studioId,
        show_date: targetDate,
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        base_price: defaultPrice,
        status: "OPEN",
        movie_title: movie.title,
        duration_minutes: duration,
        age_rating: movie.age_rating,
        studio_name: studioName,
        studio_type: studioObj?.studio_type || "REGULAR",
        cinema_id: studioObj?.cinema_id,
        cinema_name: studioObj?.cinema_name,
      };

      setDashboardData((prev) => ({
        ...prev,
        schedules: [...(prev?.schedules || []), optimisticItem],
      }));

      // 3. Persist to PostgreSQL database in real-time
      try {
        const res = await fetch("/api/admin/slots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            spaceId: Number(movie.id),
            roomId: Number(studioId),
            slotDate: targetDate,
            startTime,
            endTime,
            basePrice: defaultPrice,
            repeatDays: dragRepeatDays,
            operatorName: currentUser?.fullName || "Petugas Workspace",
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          // Rollback on conflict / DB error
          setDashboardData((prev) => ({
            ...prev,
            schedules: (prev?.schedules || []).filter((s) => s.id !== tempId),
          }));
          showToast("error", "Gagal Menjadwalkan", data.error || "Gagal menyimpan jadwal.");
        } else {
          // Permanently sync with real DB record
          setDashboardData((prev) => ({
            ...prev,
            schedules: (prev?.schedules || []).map((s) =>
              s.id === tempId ? { ...s, id: data.schedule.id } : s
            ),
          }));
          const daysInfo =
            data.createdCount > 1
              ? ` untuk ${data.createdCount} hari ke depan${data.skippedCount > 0 ? ` (${data.skippedCount} bentrok dilewati)` : ""}`
              : "";
          showToast(
            "success",
            "Jadwal Tersimpan",
            `"${movie.title}" di ${studioName} (${startTime}–${endTime.slice(0, 5)})${daysInfo}`
          );
          fetchDashboardData();
        }
      } catch {
        setDashboardData((prev) => ({
          ...prev,
          schedules: (prev?.schedules || []).filter((s) => s.id !== tempId),
        }));
        showToast("error", "Koneksi Terputus", "Gagal menyimpan jadwal ke database.");
      }
      return;
    }

    // CASE 2: Dragging an existing schedule card to reschedule or change studio
    if (activeSchedule) {
      const schedule = activeSchedule;
      setDraggedSchedule(null);

      // Same slot check
      if (
        Number(schedule.studio_id) === Number(studioId) &&
        schedule.start_time.slice(0, 5) === startTime
      ) {
        return;
      }

      const duration = schedule.duration_minutes || 120;
      const newEndTime = addMinutesToTime(startTime, duration + 15);
      const studioObj = dashboardData?.studios?.find((st) => Number(st.id) === Number(studioId));
      const studioName = studioObj?.name || `Studio ${studioId}`;

      // Collision Check excluding itself
      const collision = checkCollision(studioId, targetDate, startTime, newEndTime, schedule.id);
      if (collision.hasConflict) {
        showToast("warning", "Tabrakan Jadwal", collision.error);
        return;
      }

      // Optimistic Move
      const prevSchedules = dashboardData?.schedules || [];
      setDashboardData((prev) => ({
        ...prev,
        schedules: (prev?.schedules || []).map((s) =>
          s.id === schedule.id
            ? {
              ...s,
              studio_id: studioId,
              studio_name: studioName,
              start_time: `${startTime}:00`,
              end_time: `${newEndTime}:00`,
            }
            : s
        ),
      }));

      // Persist PATCH to DB
      try {
        const res = await fetch("/api/admin/slots", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: schedule.id,
            roomId: Number(studioId),
            slotDate: targetDate,
            startTime,
            endTime: newEndTime,
            operatorName: currentUser?.fullName || "Petugas Workspace",
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          // Rollback
          setDashboardData((prev) => ({ ...prev, schedules: prevSchedules }));
          showToast("error", "Gagal Memindahkan", data.error || "Gagal mengubah jadwal.");
        } else {
          showToast(
            "success",
            "Jadwal Dipindahkan",
            `"${schedule.movie_title}" dipindahkan ke ${studioName} (${startTime} - ${newEndTime.slice(0, 5)})`
          );
          fetchDashboardData();
        }
      } catch {
        setDashboardData((prev) => ({ ...prev, schedules: prevSchedules }));
        showToast("error", "Koneksi Terputus", "Gagal memperbarui jadwal di database.");
      }
    }
  };

  // Save Schedule Handler (from Modal form)
  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (collisionWarning) {
      showToast("warning", "Tabrakan Jadwal", collisionWarning);
      return;
    }

    setIsSubmittingSchedule(true);
    try {
      const isEditing = Boolean(editingScheduleId);
      const res = await fetch("/api/admin/slots", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEditing ? { id: editingScheduleId } : {}),
          spaceId: Number(scheduleForm.movieId),
          roomId: Number(scheduleForm.studioId),
          slotDate: scheduleForm.showDate,
          startTime: scheduleForm.startTime,
          endTime: scheduleForm.endTime,
          basePrice: Number(scheduleForm.basePrice),
          ...(!isEditing ? { repeatDays: Number(scheduleForm.repeatDays) || 1 } : {}),
          operatorName: currentUser?.fullName || "Workspace Administrator",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal", data.error || "Gagal menyimpan jadwal.");
      } else {
        const msg = isEditing
          ? "Perubahan jadwal berhasil disimpan."
          : data.createdCount > 1
            ? `Tersimpan untuk ${data.createdCount} hari${data.skippedCount > 0 ? ` (${data.skippedCount} slot dilewati karena bentrok)` : ""}.`
            : "Jadwal penayangan berhasil disimpan ke database.";
        showToast("success", isEditing ? "Jadwal Diperbarui" : "Jadwal Tersimpan", msg);
        setScheduleModalOpen(false);
        setEditingScheduleId(null);
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Terjadi gangguan koneksi saat menyimpan jadwal.");
    } finally {
      setIsSubmittingSchedule(false);
    }
  };

  // Copy entire day's schedules for active branch to next 7 days
  const handleCopyDayToWeek = async () => {
    if (isScheduleReadOnly || daySchedules.length === 0) return;
    setIsCopyingWeek(true);
    try {
      const roomIds = displayedStudios.map((st) => Number(st.id));
      const res = await fetch("/api/admin/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "COPY_DAY",
          sourceDate: selectedDate,
          targetDays: 7,
          roomIds,
          operatorName: currentUser?.fullName || "Workspace Administrator",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menyalin", data.error || "Gagal menyalin jadwal mingguan.");
      } else {
        showToast(
          "success",
          "Jadwal Mingguan Diterapkan",
          `${data.createdCount} jadwal disalin ke 6 hari berikutnya${data.skippedCount > 0 ? ` (${data.skippedCount} bentrok dilewati)` : ""}.`
        );
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menyalin jadwal mingguan.");
    } finally {
      setIsCopyingWeek(false);
    }
  };

  // Delete Schedule Execution (Zero Browser alert/confirm)
  const executeDeleteSchedule = async (scheduleId, movieTitle) => {
    setDeleteConfirmId(null);
    try {
      const res = await fetch(`/api/admin/slots?id=${scheduleId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menghapus", data.error || "Gagal menghapus jadwal.");
      } else {
        setDashboardData((prev) => ({
          ...prev,
          schedules: (prev?.schedules || []).filter((s) => s.id !== scheduleId),
        }));
        showToast("success", "Jadwal Dihapus", `Penayangan "${movieTitle}" telah dihapus.`);
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menghapus jadwal.");
    }
  };

  // Studios filtered by selected cinema branch and user role
  const displayedStudios = useMemo(() => {
    if (!dashboardData?.studios) return [];
    if (isCinemaOfficer || isOutletStaff) {
      const userCinemaId = currentUser?.cinemaId;
      if (userCinemaId) {
        return dashboardData.studios.filter((s) => Number(s.cinema_id) === Number(userCinemaId));
      }
      const defaultCinemaId = dashboardData.cinemas?.[0]?.id;
      return dashboardData.studios.filter((s) => Number(s.cinema_id) === Number(defaultCinemaId));
    }
    if (selectedCinemaId === "ALL") return dashboardData.studios;
    return dashboardData.studios.filter((st) => String(st.cinema_id) === String(selectedCinemaId));
  }, [dashboardData?.studios, dashboardData?.cinemas, isCinemaOfficer, isOutletStaff, currentUser, selectedCinemaId]);

  // Filtered schedules for selected date and cinema branch
  const daySchedules = useMemo(() => {
    if (!dashboardData?.schedules || !selectedDate) return [];
    const targetDate = normalizeDateStr(selectedDate);
    return dashboardData.schedules.filter((s) => {
      const sDate = normalizeDateStr(s.show_date);
      if (sDate !== targetDate) return false;
      if (isCinemaOfficer || isOutletStaff) {
        const userCinemaId = currentUser?.cinemaId || dashboardData.cinemas?.[0]?.id;
        return Number(s.cinema_id) === Number(userCinemaId);
      }
      if (selectedCinemaId === "ALL") return true;
      return String(s.cinema_id) === String(selectedCinemaId);
    });
  }, [dashboardData?.schedules, dashboardData?.cinemas, selectedDate, selectedCinemaId, isCinemaOfficer, isOutletStaff, currentUser]);

  // Active studio for dedicated single-studio tabbed timetable
  const currentActiveStudio = useMemo(() => {
    if (!displayedStudios || displayedStudios.length === 0) return null;
    if (selectedStudioTab === "ALL") return null;
    if (selectedStudioTab === "FIRST") return displayedStudios[0];
    return displayedStudios.find((st) => String(st.id) === String(selectedStudioTab)) || displayedStudios[0];
  }, [displayedStudios, selectedStudioTab]);

  // Handle Add / Edit Location (Admin Only)
  const handleAddCinema = async (e) => {
    e.preventDefault();
    if (!cinemaForm.name.trim() || !cinemaForm.city.trim() || !cinemaForm.address.trim()) {
      showToast("error", "Form Belum Lengkap", "Nama lokasi, kota, dan alamat lengkap wajib diisi.");
      return;
    }
    setIsSubmittingCinema(true);
    const isEdit = Boolean(cinemaForm.id);
    try {
      const res = await fetch("/api/admin/venue", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...cinemaForm,
          operatorName: currentUser?.fullName || "Administrator Utama",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menyimpan", data.error || "Gagal menyimpan data lokasi.");
      } else {
        setCinemaModalOpen(false);
        setCinemaForm({ id: null, name: "", city: "JAKARTA", address: "", openHours: "08:00 - 22:00 WIB", facilities: "" });
        showToast(
          "success",
          isEdit ? "Lokasi Diperbarui" : "Lokasi Ditambahkan",
          `Lokasi "${cinemaForm.name}" berhasil ${isEdit ? "diperbarui" : "ditambahkan"}.`
        );
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menyimpan data lokasi.");
    } finally {
      setIsSubmittingCinema(false);
    }
  };

  const handlePosterFileChange = async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    const file = await convertToWebpFile(rawFile);
    if (file.size > 3 * 1024 * 1024) {
      showToast("warning", "Ukuran Terlalu Besar", "Maksimal ukuran gambar cover adalah 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMovieForm((prev) => ({
        ...prev,
        posterDataUrl: String(reader.result || ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const EMPTY_MOVIE_FORM = {
    title: "",
    genre: "",
    durationMinutes: 120,
    ageRating: "13+",
    releaseDate: "",
    status: "NOW_SHOWING",
    badgeFormat: `${BRAND.brandName} Regular`,
    basePrice: 35000,
    posterSrc: "",
    posterDataUrl: "",
    synopsis: "",
    trailerUrl: "",
  };

  const openAddMovieModal = () => {
    setEditingMovieId(null);
    setMovieForm(EMPTY_MOVIE_FORM);
    setMovieModalOpen(true);
  };

  const openEditMovieModal = (movie) => {
    const formattedDate = movie.release_date
      ? String(movie.release_date).slice(0, 10)
      : "";
    setEditingMovieId(movie.id);
    setMovieForm({
      title: movie.title || "",
      genre: movie.genre || "",
      durationMinutes: Number(movie.duration_minutes) || 120,
      ageRating: movie.age_rating || "13+",
      releaseDate: formattedDate,
      status: movie.status || "NOW_SHOWING",
      badgeFormat: movie.badge_format || `${BRAND.brandName} Regular`,
      basePrice: Number(movie.base_price) || 35000,
      posterSrc: movie.poster_src || "",
      posterDataUrl: "",
      synopsis: movie.synopsis || "",
      trailerUrl: movie.trailer_id ? `https://www.youtube.com/watch?v=${movie.trailer_id}` : "",
    });
    setMovieModalOpen(true);
  };

  // Handle Add / Edit Movie (Admin Only)
  const handleSaveMovie = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!movieForm.title.trim() || !movieForm.genre.trim() || !movieForm.releaseDate) {
      showToast("error", "Form Belum Lengkap", "Judul, genre, dan tanggal rilis wajib diisi.");
      return;
    }
    setIsSubmittingMovie(true);
    const isEditing = Boolean(editingMovieId);
    try {
      const res = await fetch("/api/admin/spaces", {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEditing ? { id: editingMovieId } : {}),
          ...movieForm,
          category: movieForm.genre,
          capacityLabel: movieForm.ageRating,
          description: movieForm.synopsis,
          status:
            movieForm.status === "NOW_SHOWING"
              ? "AVAILABLE"
              : movieForm.status === "ADVANCE"
                ? "COMING_SOON"
                : movieForm.status,
          operatorName: currentUser?.fullName || "Superadmin",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(
          "error",
          isEditing ? "Gagal Memperbarui Film" : "Gagal Menambahkan Film",
          data.error || "Gagal menyimpan film."
        );
      } else {
        setMovieModalOpen(false);
        setEditingMovieId(null);
        setMovieForm(EMPTY_MOVIE_FORM);
        showToast(
          "success",
          isEditing ? "Film Diperbarui" : "Film Ditambahkan",
          isEditing
            ? `Perubahan untuk "${data.movie.title}" berhasil disimpan.`
            : `"${data.movie.title}" masuk ke katalog.`
        );
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menyimpan data film.");
    } finally {
      setIsSubmittingMovie(false);
    }
  };

  const handleDeleteMovie = async (movie) => {
    if (!isAdmin) return;
    if (!window.confirm(`Hapus film "${movie.title}" dari katalog?`)) return;
    try {
      const op = encodeURIComponent(currentUser?.fullName || "Superadmin");
      const res = await fetch(`/api/admin/spaces?id=${movie.id}&operatorName=${op}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menghapus Film", data.error || "Film tidak dapat dihapus.");
      } else {
        showToast("success", "Film Dihapus", `"${movie.title}" telah dihapus dari katalog.`);
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menghapus film.");
    }
  };

  // Effective branch ID for Studios & Seat Map tab
  const effectiveStudioBranchId = useMemo(() => {
    if (isCinemaOfficer || isOutletStaff) {
      return String(currentUser?.cinemaId || dashboardData?.cinemas?.[0]?.id || "NONE");
    }
    return studioBranchId;
  }, [isCinemaOfficer, isOutletStaff, currentUser, dashboardData?.cinemas, studioBranchId]);

  const branchStudiosList = useMemo(() => {
    if (!dashboardData?.studios || effectiveStudioBranchId === "NONE") return [];
    return dashboardData.studios.filter((st) => String(st.cinema_id) === String(effectiveStudioBranchId));
  }, [dashboardData?.studios, effectiveStudioBranchId]);

  // Handle Add Studio inside selected branch
  const handleAddStudio = async (e) => {
    e.preventDefault();
    if (effectiveStudioBranchId === "NONE" || !studioForm.name.trim()) {
      showToast("error", "Data Belum Lengkap", "Pilih cabang dan isi nama studio.");
      return;
    }
    setIsSubmittingStudio(true);
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: studioForm.name,
          roomType: studioForm.studioType || "OPEN_DESK",
          rowsCount: studioForm.rowsCount,
          colsCount: studioForm.colsCount,
          operatorName: currentUser?.fullName || "Administrator",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menambahkan Zona", data.error || "Gagal menyimpan zona.");
      } else {
        setStudioModalOpen(false);
        setStudioForm({ name: "", studioType: "REGULAR", rowsCount: 8, colsCount: 8 });
        showToast("success", "Zona Dibuat", `"${(data.room || data.studio)?.name}" & denah meja awal berhasil dibuat.`);
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menyimpan studio.");
    } finally {
      setIsSubmittingStudio(false);
    }
  };

  // Open Studio Detail & Load Physical Seat Map from DB
  const openStudioSeatDetail = async (studio) => {
    setActiveDetailStudio(studio);
    setSeatMapLoading(true);
    try {
      const res = await fetch(`/api/admin/rooms?roomId=${studio.id}`);
      const data = await res.json();
      const loadedDesks = data.desks || data.seats || [];
      if (data.success && Array.isArray(loadedDesks)) {
        setSeatMapSeats(loadedDesks);
        if (loadedDesks.length > 0) {
          const maxRowIdx = Math.max(...loadedDesks.map((s) => "ABCDEFGHIJKLMN".indexOf(s.row_label))) + 1;
          const maxColNum = Math.max(...loadedDesks.map((s) => Number(s.seat_number)));
          setSeatGridRows(Math.max(4, maxRowIdx));
          setSeatGridCols(Math.max(4, maxColNum));
        } else {
          setSeatGridRows(8);
          setSeatGridCols(8);
        }
      }
    } catch {
      showToast("error", "Gagal Memuat Denah", "Tidak dapat mengambil data kursi dari server.");
    } finally {
      setSeatMapLoading(false);
    }
  };

  // Generate fresh grid of seats in editor
  const handleGenerateSeatGrid = () => {
    const rowLetters = "ABCDEFGHIJKLMN";
    const rows = Math.max(1, Math.min(14, Number(seatGridRows) || 8));
    const cols = Math.max(1, Math.min(18, Number(seatGridCols) || 8));
    const defaultTier = activeDetailStudio?.studio_type === "VIPOLOS" ? "VIP" : "STANDARD";
    const defaultMult = defaultTier === "VIP" ? 1.5 : 1.0;

    const generated = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 1; c <= cols; c++) {
        generated.push({
          row_label: rowLetters[r],
          seat_number: c,
          seat_tier: defaultTier,
          price_multiplier: defaultMult,
        });
      }
    }
    setSeatMapSeats(generated);
  };

  // Click a cell in Seat Map Builder to paint tier or toggle aisle
  const handleSeatCellClick = (rowLabel, colNum, pairedColNum = null) => {
    const colsCount = Math.max(1, Math.min(18, Number(seatGridCols) || 8));
    setSeatMapSeats((prev) => {
      if (seatBrush === "AISLE") {
        const toRemove = new Set([Number(colNum)]);
        if (pairedColNum) toRemove.add(Number(pairedColNum));
        return prev.filter((s) => !(s.row_label === rowLabel && toRemove.has(Number(s.seat_number))));
      }

      if (seatBrush === "SWEETBOX") {
        const targetCols =
          colsCount <= 1
            ? [1]
            : colNum >= colsCount
              ? [colsCount - 1, colsCount]
              : [colNum, colNum + 1];

        let updated = [...prev];
        for (const c of targetCols) {
          const idx = updated.findIndex((s) => s.row_label === rowLabel && Number(s.seat_number) === Number(c));
          if (idx === -1) {
            updated.push({ row_label: rowLabel, seat_number: c, seat_tier: "SWEETBOX", price_multiplier: 2.0 });
          } else {
            updated[idx] = { ...updated[idx], seat_tier: "SWEETBOX", price_multiplier: 2.0 };
          }
        }
        return updated;
      }

      const mult = seatBrush === "VIP" ? 1.5 : 1.0;
      const targetCols = pairedColNum ? [Number(colNum), Number(pairedColNum)] : [Number(colNum)];
      let updated = [...prev];
      for (const c of targetCols) {
        const idx = updated.findIndex((s) => s.row_label === rowLabel && Number(s.seat_number) === c);
        if (idx === -1) {
          updated.push({ row_label: rowLabel, seat_number: c, seat_tier: seatBrush, price_multiplier: mult });
        } else {
          updated[idx] = { ...updated[idx], seat_tier: seatBrush, price_multiplier: mult };
        }
      }
      return updated;
    });
  };

  // Save edited seat map to PostgreSQL
  const handleSaveSeatMap = async () => {
    if (!activeDetailStudio) return;
    setIsSavingSeats(true);
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: activeDetailStudio.id,
          desks: seatMapSeats.map((s) => ({
            ...s,
            desk_number: s.desk_number || `${s.row_label}${s.seat_number}`,
            desk_tier: s.desk_tier || s.seat_tier || "STANDARD",
          })),
          operatorName: currentUser?.fullName || "Administrator",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menyimpan Denah", data.error || "Terjadi kesalahan saat menyimpan kursi.");
      } else {
        setActiveDetailStudio((prev) => (prev ? { ...prev, total_capacity: data.totalCapacity } : null));
        showToast("success", "Denah Kursi Disimpan", `Total ${data.totalCapacity} kursi fisik tersimpan di database.`);
        fetchDashboardData();
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menyimpan denah kursi.");
    } finally {
      setIsSavingSeats(false);
    }
  };

  const filteredMovies = useMemo(() => {
    if (!dashboardData?.movies) return [];
    return dashboardData.movies.filter((m) => {
      const matchStatus = movieFilter === "ALL" || m.status === movieFilter;
      const matchSearch =
        m.title.toLowerCase().includes(movieSearch.toLowerCase()) ||
        m.genre.toLowerCase().includes(movieSearch.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [dashboardData?.movies, movieFilter, movieSearch]);

  useEffect(() => {
    setMoviePage(1);
  }, [movieFilter, movieSearch]);

  useEffect(() => {
    setSchedulePage(1);
  }, [selectedDate, selectedCinemaId]);

  const paginatedMovies = useMemo(() => {
    const start = (moviePage - 1) * PAGE_SIZE;
    return filteredMovies.slice(start, start + PAGE_SIZE);
  }, [filteredMovies, moviePage]);

  const paginatedSchedules = useMemo(() => {
    const start = (schedulePage - 1) * PAGE_SIZE;
    return daySchedules.slice(start, start + PAGE_SIZE);
  }, [daySchedules, schedulePage]);

  const openAddUserModal = () => {
    setEditingUserId(null);
    const defaultCinemaId = isCinemaOfficer
      ? String(currentUser?.cinemaId || dashboardData?.cinemas?.[0]?.id || "")
      : String(dashboardData?.cinemas?.[0]?.id || "");
    setUserForm({
      name: "",
      email: "",
      phoneNumber: "",
      password: "",
      role: isCinemaOfficer ? "KASIR" : "OFFICER",
      cinemaId: defaultCinemaId,
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (targetUser) => {
    setEditingUserId(targetUser.id);
    const defaultCinemaId = isCinemaOfficer
      ? String(currentUser?.cinemaId || targetUser.cinema_id || dashboardData?.cinemas?.[0]?.id || "")
      : String(targetUser.cinema_id || dashboardData?.cinemas?.[0]?.id || "");
    setUserForm({
      name: targetUser.name || "",
      email: targetUser.email || "",
      phoneNumber: targetUser.phone_number || "",
      password: "",
      role: targetUser.role || "KASIR",
      cinemaId: defaultCinemaId,
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!userForm.name.trim() || !userForm.email.trim() || !userForm.phoneNumber.trim()) {
      showToast("error", "Form Belum Lengkap", "Nama, email, dan nomor telepon wajib diisi.");
      return;
    }
    if (!editingUserId && !userForm.password.trim()) {
      showToast("error", "Password Wajib Diisi", "Password minimal 6 karakter untuk akun baru.");
      return;
    }
    if (userForm.password.trim() && userForm.password.trim().length < 6) {
      showToast("error", "Password Terlalu Pendek", "Password baru minimal 6 karakter.");
      return;
    }

    setIsSubmittingUser(true);
    try {
      const isEdit = Boolean(editingUserId);
      const res = await fetch("/api/admin/users", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingUserId } : {}),
          ...userForm,
          creatorRole: currentUser?.role,
          creatorCinemaId: currentUser?.cinemaId || null,
          operatorName: currentUser?.fullName || "Admin",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", isEdit ? "Gagal Memperbarui Akun" : "Gagal Menambahkan Akun", data.error || "Terjadi kesalahan.");
      } else {
        setUserModalOpen(false);
        setEditingUserId(null);
        showToast(
          "success",
          isEdit ? "Akun Diperbarui" : "Akun Berhasil Dibuat",
          isEdit
            ? `Data akun ${data.user.name}${userForm.password.trim() ? " & password baru" : ""} berhasil disimpan.`
            : `${data.user.name} (${data.user.role === "OFFICER" ? "Admin Cabang" : data.user.role === "KASIR" ? "Kasir" : "Admin Pusat"}) siap digunakan.`
        );
        fetchUsers(usersPage);
        fetchDashboardData({ silent: true });
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menyimpan data akun pengguna.");
    } finally {
      setIsSubmittingUser(false);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (Number(targetUser.id) === Number(currentUser?.id)) {
      showToast("warning", "Tidak Diizinkan", "Anda tidak dapat menghapus akun yang sedang digunakan.");
      return;
    }
    if (!window.confirm(`Hapus akun "${targetUser.name}"?`)) return;
    try {
      const params = new URLSearchParams({
        id: String(targetUser.id),
        creatorRole: currentUser?.role || "",
        operatorName: currentUser?.fullName || "Admin",
      });
      if (currentUser?.cinemaId) params.set("creatorCinemaId", String(currentUser.cinemaId));

      const res = await fetch(`/api/admin/users?${params.toString()}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Gagal Menghapus Akun", data.error || "Akun tidak dapat dihapus.");
      } else {
        showToast("success", "Akun Dihapus", `Akun "${targetUser.name}" telah dihapus.`);
        fetchUsers(usersPage);
        fetchDashboardData({ silent: true });
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal menghapus akun.");
    }
  };

  const verifyTicketByCode = async (rawCode) => {
    let cleanCode = String(rawCode || "").trim();
    if (!cleanCode) return;

    // Handle JSON QR payload if QR contains JSON object
    if (cleanCode.startsWith("{")) {
      try {
        const parsed = JSON.parse(cleanCode);
        cleanCode = parsed.bookingCode || parsed.booking_code || parsed.code || parsed.qrToken || cleanCode;
      } catch {
        // Keep raw string
      }
    }

    setTicketInput(cleanCode);
    setScannerLoading(true);
    setScannerMessage(null);
    try {
      const res = await fetch("/api/admin/validate-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleanCode, action: "VERIFY" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setScannerMessage({ type: "error", text: data.error || "Tiket tidak ditemukan." });
        setVerifiedTicket(null);
      } else {
        setVerifiedTicket(data);
        setScannerMessage({ type: "success", text: "Tiket valid dan siap diverifikasi." });
        setTicketInput("");
        setTimeout(() => scannerInputRef.current?.focus(), 80);
        if (wasCameraActiveRef.current) {
          wasCameraActiveRef.current = false;
          setTimeout(() => startCamera(), 200);
        }
      }
    } catch {
      setScannerMessage({ type: "error", text: "Koneksi terputus." });
    } finally {
      setScannerLoading(false);
    }
  };

  const handleVerifyTicket = async (e) => {
    if (e) e.preventDefault();
    if (!ticketInput.trim() && verifiedTicket?.booking?.booking_code && !scannerLoading) {
      const alreadyCheckedIn = verifiedTicket.seats?.every((s) => s.seat_status === "CHECKED_IN");
      if (alreadyCheckedIn) {
        printPhysicalTicket(verifiedTicket);
      } else {
        await handleCheckInTicket();
      }
      return;
    }
    await verifyTicketByCode(ticketInput);
  };

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const scannerInputRef = useRef(null);
  const wasCameraActiveRef = useRef(false);
  const lastScannedRef = useRef({ code: "", time: 0 });

  const startCamera = async () => {
    setCameraError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Browser tidak mendukung akses kamera (pastikan menggunakan HTTPS atau localhost).");
      return;
    }

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;
      setCameraActive(true);

      // Attach stream after video element renders
      const detector =
        typeof window !== "undefined" && "BarcodeDetector" in window
          ? new window.BarcodeDetector({ formats: ["qr_code"] })
          : null;

      let scanningBusy = false;
      const scanFrame = async () => {
        if (!streamRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video && !video.srcObject) {
          video.srcObject = stream;
          video.setAttribute("playsinline", "true");
          video.play().catch(() => { });
        }

        if (video && canvas && video.readyState >= 2 && video.videoWidth > 0 && !scanningBusy) {
          scanningBusy = true;
          try {
            if (detector) {
              const barcodes = await detector.detect(video);
              if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                const val = barcodes[0].rawValue.trim();
                const now = Date.now();
                if (lastScannedRef.current.code === val && now - lastScannedRef.current.time < 2500) {
                  rafRef.current = requestAnimationFrame(scanFrame);
                  return;
                }
                lastScannedRef.current = { code: val, time: now };
                wasCameraActiveRef.current = true;
                stopCamera();
                showToast("info", "QR Terdeteksi", `Memeriksa kode: ${val}`);
                verifyTicketByCode(val);
                return;
              }
            }

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "attemptBoth",
              });
              if (code && code.data) {
                const val = code.data.trim();
                const now = Date.now();
                if (lastScannedRef.current.code === val && now - lastScannedRef.current.time < 2500) {
                  rafRef.current = requestAnimationFrame(scanFrame);
                  return;
                }
                lastScannedRef.current = { code: val, time: now };
                wasCameraActiveRef.current = true;
                stopCamera();
                showToast("info", "QR Terdeteksi", `Memeriksa kode: ${val}`);
                verifyTicketByCode(val);
                return;
              }
            }
          } catch {
            // Continue scanning next frame
          } finally {
            scanningBusy = false;
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      setCameraError("Izin kamera ditolak atau kamera tidak tersedia.");
      setCameraActive(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "scanner") {
      stopCamera();
    } else {
      setTimeout(() => scannerInputRef.current?.focus(), 60);
    }
    return () => stopCamera();
  }, [activeTab]);

  // Keyboard shortcut: press Enter on scanner tab when input is empty & ticket is displayed -> auto check-in & print
  useEffect(() => {
    if (activeTab !== "scanner") return;
    const onKeyDown = (e) => {
      if (e.key !== "Enter") return;
      const tag = document.activeElement?.tagName;
      if (tag === "BUTTON" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (tag === "INPUT" && document.activeElement !== scannerInputRef.current) return;
      if (ticketInput.trim() || scannerLoading || !verifiedTicket?.booking?.booking_code) return;

      e.preventDefault();
      const alreadyCheckedIn = verifiedTicket.seats?.every((s) => s.seat_status === "CHECKED_IN");
      if (alreadyCheckedIn) {
        printPhysicalTicket(verifiedTicket);
      } else {
        handleCheckInTicket();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, ticketInput, scannerLoading, verifiedTicket]);

  const escapeHtml = (val) =>
    String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const printPhysicalTicket = (ticketData) => {
    if (!ticketData?.booking || typeof window === "undefined") return;
    const b = ticketData.booking;
    const seatStr = (ticketData.seats || []).map((s) => `${s.row_label}${s.seat_number}`).join(", ") || "-";
    const showTimeStr = b.start_time ? `${String(b.start_time).slice(0, 5)} WIB` : "-";
    const showDateStr = b.show_date
      ? new Date(b.show_date).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
      : "-";

    const win = window.open("", "_blank", "width=420,height=680");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tiket ${escapeHtml(b.booking_code)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', Arial, sans-serif; }
    body { background: #f4f4f5; padding: 20px; display: flex; justify-content: center; }
    .ticket { width: 320px; background: #fff; border-radius: 16px; overflow: hidden; border: 1px solid #e4e4e7; box-shadow: 0 10px 25px rgba(0,0,0,0.08); }
    .head { background: #18181b; color: #fff; padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; }
    .brand span { color: ${escapeHtml(BRAND_CSS_VARS["--brand-accent"])}; }
    .badge { background: ${escapeHtml(BRAND_CSS_VARS["--brand-primary-dark"])}; color: #fff; font-size: 10px; font-weight: 700; padding: 4px 10px; border-radius: 999px; letter-spacing: 0.06em; }
    .body { padding: 20px; }
    .movie { font-size: 17px; font-weight: 800; color: #09090b; line-height: 1.25; margin-bottom: 4px; text-transform: uppercase; }
    .cinema { font-size: 11px; color: #52525b; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 14px 0; border-top: 1px dashed #d4d4d8; border-bottom: 1px dashed #d4d4d8; }
    .lbl { font-size: 9px; text-transform: uppercase; color: #71717a; letter-spacing: 0.06em; margin-bottom: 2px; }
    .val { font-size: 13px; font-weight: 700; color: #18181b; }
    .seat-box { margin-top: 14px; background: #fef3c7; border: 1px solid #fcd34d; border-radius: 10px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; }
    .seat-val { font-size: 18px; font-weight: 900; color: #92400e; }
    .stub { padding: 16px 20px; background: #fafafa; border-top: 2px dashed #d4d4d8; text-align: center; }
    .code { font-family: monospace; font-size: 16px; font-weight: 800; letter-spacing: 2px; color: #18181b; }
    .note { font-size: 10px; color: #71717a; margin-top: 4px; }
    @media print { body { background: #fff; padding: 0; } .ticket { box-shadow: none; border: 1px solid #d4d4d8; } }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="head">
      <div class="brand">${escapeHtml(BRAND.brandPrefix)}<span>${escapeHtml(BRAND.brandAccent)}</span></div>
      <div class="badge">ADMIT ONE</div>
    </div>
    <div class="body">
      <div class="movie">${escapeHtml(b.movie_title || `Film ${BRAND.brandName}`)}</div>
      <div class="cinema">${escapeHtml(b.cinema_name || BRAND.brandName)} • ${escapeHtml(b.studio_name || "Studio")}</div>
      <div class="grid">
        <div><div class="lbl">Tanggal</div><div class="val">${escapeHtml(showDateStr)}</div></div>
        <div><div class="lbl">Jam Tayang</div><div class="val">${escapeHtml(showTimeStr)}</div></div>
        <div><div class="lbl">Pemesan</div><div class="val">${escapeHtml(b.customer_name || "-")}</div></div>
        <div><div class="lbl">Status</div><div class="val">CHECKED-IN</div></div>
      </div>
      <div class="seat-box">
        <div><div class="lbl" style="color:#92400e">Nomor Kursi</div></div>
        <div class="seat-val">${escapeHtml(seatStr)}</div>
      </div>
    </div>
    <div class="stub">
      <div class="code">${escapeHtml(b.booking_code)}</div>
      <div class="note">Selamat menyaksikan film Anda di ${escapeHtml(BRAND.brandName)}</div>
    </div>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  const handleCheckInTicket = async () => {
    if (!verifiedTicket?.booking?.booking_code) return;

    setScannerLoading(true);
    try {
      const res = await fetch("/api/admin/validate-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: verifiedTicket.booking.booking_code,
          action: "CHECK_IN",
          officerName: currentUser?.fullName || "Petugas Bioskop",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast("error", "Check-in Gagal", data.error || "Gagal check-in.");
      } else {
        setVerifiedTicket(data);
        setScannerMessage({
          type: "success",
          text: data.alreadyCheckedIn ? "Sudah pernah check-in." : "Check-in berhasil.",
        });
        showToast("success", "Check-in Berhasil", "Penonton telah diverifikasi masuk gate.");
        fetchDashboardData();
        if (!data.alreadyCheckedIn) {
          printPhysicalTicket(data);
        }
        // Reset scanner state for next ticket & restore camera if it was active
        setTicketInput("");
        setVerifiedTicket(null);
        setScannerMessage(null);
        setTimeout(() => scannerInputRef.current?.focus(), 120);
        if (wasCameraActiveRef.current) {
          wasCameraActiveRef.current = false;
          setTimeout(() => startCamera(), 200);
        }
      }
    } catch {
      showToast("error", "Koneksi Terputus", "Gagal memproses check-in.");
    } finally {
      setScannerLoading(false);
    }
  };

  const metrics = dashboardData?.metrics || {
    totalCinemas: 0,
    totalStudios: 0,
    totalSeats: 0,
    totalMovies: 0,
    nowShowingCount: 0,
    advanceCount: 0,
    totalSchedules: 0,
    totalUsers: 0,
    totalBookings: 0,
    paidBookings: 0,
    refundedBookings: 0,
    todayRefunded: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    totalTicketsSold: 0,
    todayTicketsSold: 0,
    checkedInCount: 0,
    availableStockAll: 0,
    availableStockToday: 0,
  };

  const isScheduleReadOnly = isOutletStaff || (isAdmin && String(selectedCinemaId) === "ALL");

  // Compute real Analytics Bar Chart groups from PostgreSQL daily90
  const analyticsChart = useMemo(() => {
    if (!selectedDate) return { groups: [], maxRev: 1, totalRev: 0, totalTix: 0 };
    const raw = dashboardData?.analytics?.daily90 || [];
    const byDate = new Map();
    raw.forEach((r) => {
      byDate.set(r.date_str, { tickets: Number(r.tickets) || 0, revenue: Number(r.revenue) || 0 });
    });

    const today = new Date(`${selectedDate}T00:00:00`);
    const formatLocalYMD = (dt) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const groups = [];

    if (analyticsPeriod === "7_DAYS") {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = formatLocalYMD(d);
        const val = byDate.get(key) || { tickets: 0, revenue: 0 };
        groups.push({
          label: d.toLocaleDateString("id-ID", { weekday: "short" }),
          bars: [{ label: key, tickets: val.tickets, revenue: val.revenue }],
        });
      }
    } else if (analyticsPeriod === "30_DAYS") {
      // Rolling 30 hari penuh dibagi menjadi 5 minggu (Minggu 1-4 = 7 hari, Minggu 5 = sisa 2 hari)
      const allDays = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = formatLocalYMD(d);
        const val = byDate.get(key) || { tickets: 0, revenue: 0 };
        allDays.push({ label: key, tickets: val.tickets, revenue: val.revenue });
      }
      for (let w = 0; w < 5; w++) {
        const bars = allDays.slice(w * 7, (w + 1) * 7);
        if (bars.length > 0) {
          groups.push({ label: `Minggu ${w + 1}`, bars });
        }
      }
    } else {
      // 3_MONTHS: 3 bulan kalender terakhir, 4-5 minggu per bulan (W5 untuk tgl 29-31)
      for (let mOffset = 2; mOffset >= 0; mOffset--) {
        const refMonth = new Date(today.getFullYear(), today.getMonth() - mOffset, 1);
        const monthName = refMonth.toLocaleDateString("id-ID", { month: "long" });
        const year = refMonth.getFullYear();
        const month = refMonth.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const weekCount = daysInMonth > 28 ? 5 : 4;
        const buckets = Array.from({ length: weekCount }, (_, idx) => ({
          label: `${monthName} W${idx + 1}`,
          tickets: 0,
          revenue: 0,
        }));
        for (let day = 1; day <= daysInMonth; day++) {
          const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const val = byDate.get(key);
          if (val) {
            const bIdx = Math.min(weekCount - 1, Math.floor((day - 1) / 7));
            buckets[bIdx].tickets += val.tickets;
            buckets[bIdx].revenue += val.revenue;
          }
        }
        groups.push({ label: monthName, bars: buckets });
      }
    }

    let maxRev = 0;
    let totalRev = 0;
    let totalTix = 0;
    groups.forEach((g) =>
      g.bars.forEach((b) => {
        if (b.revenue > maxRev) maxRev = b.revenue;
        totalRev += b.revenue;
        totalTix += b.tickets;
      })
    );

    return { groups, maxRev: maxRev || 1, totalRev, totalTix };
  }, [dashboardData?.analytics?.daily90, analyticsPeriod, selectedDate]);

  // Compute real Sparklines & Sales Wave from PostgreSQL
  const salesWave = useMemo(() => {
    const trend = dashboardData?.salesTrend || {};
    let points = [];

    if (salesFreq === "DAY") {
      const src = trend.hourlyToday || [];
      const hourMap = new Map();
      src.forEach((r) => hourMap.set(Number(r.hour_num), { orders: Number(r.orders) || 0, revenue: Number(r.revenue) || 0 }));
      const slots = [8, 10, 12, 14, 16, 18, 20, 22];
      points = slots.map((h) => {
        const v1 = hourMap.get(h) || { orders: 0, revenue: 0 };
        const v2 = hourMap.get(h + 1) || { orders: 0, revenue: 0 };
        return {
          label: `${String(h).padStart(2, "0")}:00`,
          value: v1.orders + v2.orders,
          revenue: v1.revenue + v2.revenue,
        };
      });
    } else if (salesFreq === "MONTHLY") {
      const src = trend.monthly || [];
      points = src.length > 0
        ? src.map((r) => ({ label: r.label, value: Number(r.orders) || 0, revenue: Number(r.revenue) || 0 }))
        : [{ label: "Bulan Ini", value: 0, revenue: 0 }];
    } else {
      const src = trend.yearly || [];
      points = src.length > 0
        ? src.map((r) => ({ label: r.label, value: Number(r.orders) || 0, revenue: Number(r.revenue) || 0 }))
        : [{ label: selectedDate ? selectedDate.slice(0, 4) : "Tahun Ini", value: 0, revenue: 0 }];
    }

    const maxVal = Math.max(1, ...points.map((p) => p.value));
    const width = 280;
    const height = 75;
    const padY = 10;

    const coords = points.map((p, idx) => {
      const x = points.length === 1 ? width / 2 : (idx / (points.length - 1)) * width;
      const y = height - padY - ((p.value / maxVal) * (height - padY * 2));
      return { x, y, ...p };
    });

    const linePath = coords.length > 1
      ? coords.map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ")
      : `M 0,${coords[0]?.y ?? 60} L ${width},${coords[0]?.y ?? 60}`;

    const areaPath = `${linePath} L ${width},80 L 0,80 Z`;

    return { points: coords, linePath, areaPath };
  }, [dashboardData?.salesTrend, salesFreq]);

  // Sparkline 7-day path for Visitors Card
  const visitorsSparkline = useMemo(() => {
    if (!selectedDate) return { tixPath: "M 0,24 L 80,24", revPath: "M 0,24 L 80,24" };
    const raw = dashboardData?.analytics?.daily90 || [];
    const byDate = new Map();
    raw.forEach((r) => byDate.set(r.date_str, { tickets: Number(r.tickets) || 0, revenue: Number(r.revenue) || 0 }));
    const today = new Date(`${selectedDate}T00:00:00`);
    const vals = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().split("T")[0];
      vals.push(byDate.get(key) || { tickets: 0, revenue: 0 });
    }
    const maxTix = Math.max(1, ...vals.map((v) => v.tickets));
    const maxRev = Math.max(1, ...vals.map((v) => v.revenue));
    const tixPath = vals
      .map((v, i) => `${i === 0 ? "M" : "L"} ${((i / 6) * 80).toFixed(1)},${(26 - (v.tickets / maxTix) * 22).toFixed(1)}`)
      .join(" ");
    const revPath = vals
      .map((v, i) => `${i === 0 ? "M" : "L"} ${((i / 6) * 80).toFixed(1)},${(26 - (v.revenue / maxRev) * 22).toFixed(1)}`)
      .join(" ");
    return { tixPath, revPath };
  }, [dashboardData?.analytics?.daily90, selectedDate]);

  const navItems = useMemo(() => {
    if (isOutletStaff) {
      return [
        { id: "dashboard", label: "Dashboard", icon: "dashboard", category: "POS" },
        { id: "monitoring", label: "Monitoring Meja", icon: "schedules", category: "POS" },
        { id: "pos", label: "Kasir POS", icon: "transactions", category: "POS" },
        { id: "scanner", label: "Check-In QR", icon: "scanner", category: "POS" },
      ];
    }
    if (isCinemaOfficer) {
      return [
        { id: "dashboard", label: "Dashboard", icon: "dashboard", category: "UTAMA" },
        { id: "monitoring", label: "Monitoring Meja", icon: "schedules", category: "GATE" },
        { id: "floor-layout", label: "Denah Lantai", icon: "studios", category: "OPERASIONAL" },
        { id: "transactions", label: "Transaksi", count: transactionsMeta.totalCount, icon: "transactions", category: "UTAMA" },
        { id: "scanner", label: "Check-In QR", icon: "scanner", category: "GATE" },
        { id: "users", label: "Kasir Lokasi", icon: "users", category: "OPERASIONAL" },
      ];
    }
    return [
      { id: "dashboard", label: "Dashboard", icon: "dashboard", category: "UTAMA" },
      { id: "monitoring", label: "Monitoring Meja", icon: "schedules", category: "OPERASIONAL" },
      { id: "floor-layout", label: "Denah Lantai", icon: "studios", category: "OPERASIONAL" },
      { id: "transactions", label: "Transaksi", count: transactionsMeta.totalCount, icon: "transactions", category: "UTAMA" },
      { id: "scanner", label: "Check-In QR", icon: "scanner", category: "OPERASIONAL" },
      { id: "cinemas", label: "Profil Lokasi", count: dashboardData?.cinemas?.length || 1, icon: "cinemas", category: "OPERASIONAL" },
      { id: "payments", label: "Pembayaran", icon: "transactions", category: "OPERASIONAL" },
      { id: "users", label: "Pengguna", count: metrics.totalUsers, icon: "users", category: "KONTROL" },
      { id: "brand", label: "Branding Web", icon: "settings", category: "KONTROL" },
      { id: "audit", label: "Audit Log", icon: "audit", category: "KONTROL" },
    ];
  }, [
    isOutletStaff,
    isCinemaOfficer,
    daySchedules.length,
    transactionsMeta.totalCount,
    displayedStudios.length,
    metrics.totalMovies,
    metrics.totalStudios,
    metrics.totalUsers,
    dashboardData?.cinemas?.length,
  ]);

  // Timeline hours from 10:00 to 24:00
  const timelineHours = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

  if (authChecking) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-slate-900">
        <div className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF8F3] flex font-['Plus_Jakarta_Sans',sans-serif] antialiased text-xs text-[#141414] selection:bg-[#D94E32]/15 selection:text-[#141414]">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs"
          aria-hidden="true"
        />
      )}

      {/* Fullscreen Editorial Shell */}
      <div className="w-full flex flex-col lg:flex-row min-h-screen">
        {/* Clean White/Warm-Stone Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-white text-[#141414] flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:w-64 p-4 shrink-0 select-none border-r border-stone-200 ${sidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
            }`}
        >
          <div className="flex flex-col h-full space-y-4">
            {/* Header: Studyholic Logo */}
            <div className="flex items-center justify-between pb-3.5 border-b border-stone-200/80">
              <Link href="/" className="inline-flex flex-col gap-1 group">
                <img src="/logo_studyholic.svg" alt="Studyholic" className="h-7 w-auto" />
                <span className="text-[10px] tabular-nums tracking-[0.14em] uppercase text-[#D94E32] font-bold block">
                  {isAdmin ? "Admin Panel" : isCinemaOfficer ? "Operasional Hub" : "Kasir Resepsionis"}
                </span>
              </Link>

              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-stone-500 hover:text-[#141414] hover:bg-stone-100 transition"
                aria-label="Tutup menu"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation with Category Sections */}
            <nav className="space-y-1 flex-1 overflow-y-auto pr-1">
              {navItems.map((item, idx) => {
                const active = activeTab === item.id;
                const showCategoryHeader = idx === 0 || navItems[idx - 1].category !== item.category;

                const renderIcon = () => {
                  switch (item.icon) {
                    case "dashboard":
                      return <IconDashboard className="w-4 h-4" />;
                    case "schedules":
                      return <IconCalendar className="w-4 h-4" />;
                    case "transactions":
                      return <IconReceipt className="w-4 h-4" />;
                    case "cinemas":
                      return <IconBuilding className="w-4 h-4" />;
                    case "movies":
                      return <IconFilm className="w-4 h-4" />;
                    case "studios":
                      return <IconArmchair className="w-4 h-4" />;
                    case "users":
                      return <IconUsers className="w-4 h-4" />;
                    case "scanner":
                      return <IconBarcode className="w-4 h-4" />;
                    case "audit":
                      return <IconShield className="w-4 h-4" />;
                    default:
                      return <IconDashboard className="w-4 h-4" />;
                  }
                };

                return (
                  <div key={item.id} className="space-y-0.5">
                    {showCategoryHeader && item.category && (
                      <div className="text-[10px] tabular-nums font-bold tracking-[0.14em] uppercase text-stone-400 px-3 pt-3 pb-1 select-none">
                        {item.category}
                      </div>
                    )}
                    <button
                      onClick={() => {
                        setActiveTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`group relative flex items-center justify-between w-full px-3 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer ${active
                        ? "bg-[#D94E32] text-white font-bold shadow-xs"
                        : "text-stone-600 hover:text-[#141414] hover:bg-[#FDF8F3] font-medium"
                        }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${active
                            ? "bg-white/20 text-white"
                            : "bg-stone-100 text-stone-600 group-hover:bg-stone-200/70 group-hover:text-[#141414]"
                            }`}
                        >
                          {renderIcon()}
                        </div>
                        <span className="truncate text-xs tracking-tight">{item.label}</span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </nav>

            {/* Bottom Account & Logout */}
            <div className="pt-3 border-t border-stone-200/80 space-y-2.5">
              <div className="px-3 py-2.5 rounded-xl bg-[#FDF8F3] border border-stone-200 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#141414] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {(currentUser?.fullName || "ST")
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#141414] block truncate leading-tight">
                    {currentUser?.fullName || "Staff Aktif"}
                  </span>
                  <span className="text-[10px] text-stone-500 block truncate">
                    {isAdmin ? "Admin Pusat" : isCinemaOfficer ? "Petugas Hub" : "Kasir Lokasi"}
                  </span>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="w-full py-2.5 px-4 rounded-xl border border-stone-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-stone-700 hover:text-rose-700 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <IconLogout className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#FDF8F3]">
          {/* Topbar Header */}
          <header className="px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4 border-b border-stone-200/80 bg-[#FDF8F3]/95 backdrop-blur-xs sticky top-0 z-30">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-1.5 -ml-1 text-stone-600 hover:text-[#141414] rounded-lg hover:bg-stone-200/60 transition"
                aria-label="Buka menu"
              >
                <IconMenu className="w-4 h-4" />
              </button>

              {/* Search Bar Pill */}
              <div className="relative w-full max-w-md">
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Cari kursi, lantai, tamu, atau kode booking..."
                  className="w-full pl-9 pr-4 py-2 rounded-full border border-stone-200 bg-white text-xs text-[#141414] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#D94E32]/20 focus:border-[#D94E32]"
                />
                <IconSearch className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("floor-layout")}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#141414] hover:border-[#D94E32] hover:text-[#D94E32] transition cursor-pointer"
              >
                Denah Lantai
              </button>
              <div
                className="w-8 h-8 rounded-full bg-[#141414] text-white font-bold text-xs flex items-center justify-center tabular-nums"
                title={`${currentUser?.fullName || "Staff"} (${currentUser?.role})`}
              >
                {(currentUser?.fullName || "AD").slice(0, 2).toUpperCase()}
              </div>
            </div>
          </header>

          {/* Content Area */}
          <main className="flex-1 p-5 sm:p-8 space-y-6 max-w-[1400px] w-full mx-auto">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex justify-between items-center">
                <span>{errorMessage}</span>
                <button onClick={fetchDashboardData} className="underline font-semibold">
                  Coba lagi
                </button>
              </div>
            )}

            {/* TAB: DASHBOARD (REAL DB EXECUTIVE ANALYTICS) */}
            {activeTab === "dashboard" && dashboardData && (
              <div className="space-y-6">
                {/* Editorial Welcome + 4 KPI Strip */}
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#D94E32]">
                      Studyholic Operations
                    </p>
                    <h1 className="font-['Playfair_Display',Georgia,serif] text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#141414]">
                      Ringkasan Performa Hub
                    </h1>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("floor-layout")}
                      className="rounded-full bg-[#141414] px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 transition cursor-pointer"
                    >
                      Atur Denah Lantai
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("scanner")}
                      className="rounded-full bg-[#D94E32] px-4 py-2 text-xs font-bold text-white hover:bg-[#c44228] transition cursor-pointer"
                    >
                      Scan Check-In QR
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Total Omzet</span>
                    <div className="mt-2 text-2xl font-extrabold text-[#141414] tabular-nums">
                      Rp {Number(metrics.totalRevenue || 0).toLocaleString("id-ID")}
                    </div>
                    <span className="mt-1 inline-block text-[11px] font-semibold text-emerald-700">
                      {metrics.paidBookings || 0} transaksi lunas
                    </span>
                  </div>
                  <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Kursi / Unit Terpesan</span>
                    <div className="mt-2 text-2xl font-extrabold text-[#141414] tabular-nums">
                      {Number(metrics.totalTicketsSold || 0).toLocaleString("id-ID")}
                    </div>
                    <span className="mt-1 inline-block text-[11px] font-semibold text-stone-500">
                      dari {metrics.totalBookings || 0} total booking
                    </span>
                  </div>
                  <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Tingkat Check-In</span>
                    <div className="mt-2 text-2xl font-extrabold text-[#D94E32] tabular-nums">
                      {metrics.totalTicketsSold > 0 ? Math.round((metrics.checkedInCount / metrics.totalTicketsSold) * 100) : 0}%
                    </div>
                    <span className="mt-1 inline-block text-[11px] font-semibold text-stone-500">
                      {metrics.checkedInCount || 0} unit sudah check-in
                    </span>
                  </div>
                  <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Total Member</span>
                    <div className="mt-2 text-2xl font-extrabold text-[#141414] tabular-nums">
                      {Number(metrics.totalUsers || 0).toLocaleString("id-ID")}
                    </div>
                    <span className="mt-1 inline-block text-[11px] font-semibold text-stone-500">
                      {metrics.totalStudios || 1} lantai / zona aktif
                    </span>
                  </div>
                </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left Column (2/3 width on desktop) */}
                <div className="lg:col-span-2 space-y-5">
                  {/* 1. Analytics Bar Chart Card */}
                  <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-extrabold text-[#141414]">Grafik Pendapatan</h2>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 tabular-nums">
                            Rp {Number(analyticsChart.totalRev).toLocaleString("id-ID")}
                          </span>
                          <span className="text-[11px] text-stone-500 tabular-nums">
                            {analyticsChart.totalTix} Kursi Terpesan
                          </span>
                        </div>
                      </div>

                      <div className="relative inline-flex items-center">
                        <IconCalendar className="w-3.5 h-3.5 text-white/90 absolute left-2.5 pointer-events-none" />
                        <select
                          value={analyticsPeriod}
                          onChange={(e) => setAnalyticsPeriod(e.target.value)}
                          className="appearance-none bg-[#141414] hover:bg-stone-800 text-white text-[11px] font-semibold pl-7 pr-7 py-1.5 rounded-lg cursor-pointer focus:outline-none transition"
                        >
                          <option value="3_MONTHS">3 Months</option>
                          <option value="30_DAYS">30 Days</option>
                          <option value="7_DAYS">7 Days</option>
                        </select>
                        <span className="text-[9px] text-white/80 absolute right-2.5 pointer-events-none">▼</span>
                      </div>
                    </div>

                    {/* Bar Chart Area */}
                    <div className="relative pt-6 pb-2">
                      {/* Target Threshold Dotted Line */}
                      <div className="absolute top-10 left-0 right-0 border-b-2 border-dashed border-[#D94E32]/30 z-0 flex justify-end">
                        <span className="text-[9px] tabular-nums text-[#D94E32] bg-[#FDF8F3] px-1.5 py-0.2 rounded -mt-2.5 font-bold">
                          Target 80%
                        </span>
                      </div>

                      {/* Real DB Bars Grid */}
                      <div className="h-44 flex items-end justify-between gap-2 sm:gap-3 px-2 z-10 relative">
                        {analyticsChart.groups.map((group, gIdx) => (
                          <div
                            key={group.label}
                            style={{ flex: group.bars.length }}
                            className="flex items-end justify-center gap-1 sm:gap-1.5 h-full min-w-[48px]"
                          >
                            {group.bars.map((bar, bIdx) => {
                              const pct = bar.revenue > 0
                                ? Math.max(8, Math.round((bar.revenue / analyticsChart.maxRev) * 100))
                                : 4;
                              return (
                                <div
                                  key={bar.label || bIdx}
                                  className={`w-3 sm:w-4 rounded-t-md transition-all duration-300 cursor-pointer ${bar.revenue > 0
                                    ? bIdx % 2 === 0
                                      ? "bg-[#D94E32] hover:bg-[#c44228]"
                                      : "bg-[#141414] hover:bg-stone-700"
                                    : "bg-stone-200/80 hover:bg-stone-300"
                                    }`}
                                  style={{ height: `${pct}%` }}
                                  title={`${bar.label}: Rp ${Number(bar.revenue).toLocaleString("id-ID")} (${bar.tickets} kursi)`}
                                />
                              );
                            })}
                            {gIdx < analyticsChart.groups.length - 1 && (
                              <div className="w-px h-36 bg-stone-100 ml-1 hidden sm:block" />
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Period Labels */}
                      <div className="flex justify-between gap-2 sm:gap-3 px-2 text-center text-[11px] font-semibold text-stone-500 pt-2 border-t border-stone-100">
                        {analyticsChart.groups.map((g) => (
                          <span
                            key={g.label}
                            style={{ flex: g.bars.length }}
                            className="min-w-[48px] whitespace-nowrap px-0.5"
                          >
                            {g.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 2. Visitors & Performance Metrics Card (Real DB) */}
                  <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-4">
                    <h3 className="text-sm font-bold text-slate-900">Visitors & Performa</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
                      {/* Row 1 Metric: Real Tiket Terjual */}
                      <div className="flex items-center justify-between sm:pr-4 pt-2 sm:pt-0">
                        <div>
                          <div className="text-2xl font-black font-sans text-slate-900 tabular-nums tracking-tight">
                            {Number(metrics.totalTicketsSold || 0).toLocaleString("id-ID")}
                          </div>
                          <span className="text-[10px] tabular-nums text-slate-400 font-semibold uppercase tracking-wider">
                            Tiket Terjual
                          </span>
                        </div>

                        {/* SVG Sparkline Green from Real DB */}
                        <div className="w-20 h-8 flex items-center">
                          <svg className="w-full h-full overflow-visible" viewBox="0 0 80 30" fill="none">
                            <path d={visitorsSparkline.tixPath} stroke="#84CC16" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </div>

                        <div
                          className="text-right"
                          title="Persentase booking berstatus PAID dari total seluruh booking"
                        >
                          <div className="text-sm font-bold font-sans text-slate-900 tabular-nums">
                            {metrics.totalBookings > 0 ? Math.round((metrics.paidBookings / metrics.totalBookings) * 100) : 0}%
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80">
                            <IconArrowUp className="w-2.5 h-2.5" /> PAID
                          </span>
                        </div>
                      </div>

                      {/* Row 2 Metric: Real Total Omzet */}
                      <div className="flex items-center justify-between sm:pl-4 pt-3 sm:pt-0">
                        <div>
                          <div className="text-2xl font-black font-sans text-slate-900 tabular-nums tracking-tight">
                            Rp {Number(metrics.totalRevenue || 0).toLocaleString("id-ID")}
                          </div>
                          <span className="text-[10px] tabular-nums text-slate-400 font-semibold uppercase tracking-wider">
                            Total Omzet
                          </span>
                        </div>

                        {/* SVG Sparkline Cyan from Real DB */}
                        <div className="w-20 h-8 flex items-center">
                          <svg className="w-full h-full overflow-visible" viewBox="0 0 80 30" fill="none">
                            <path d={visitorsSparkline.revPath} stroke="#06B6D4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </div>

                        <div
                          className="text-right"
                          title="Persentase tiket terjual yang sudah check-in / di-scan di Gate"
                        >
                          <div className="text-sm font-bold font-sans text-slate-900 tabular-nums">
                            {metrics.totalTicketsSold > 0 ? Math.round((metrics.checkedInCount / metrics.totalTicketsSold) * 100) : 0}%
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80">
                            <IconCheck className="w-2.5 h-2.5" /> GATE
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Transaksi Terbaru (Real DB Feed) */}
                  <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Booking Terbaru</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("transactions")}
                        className="text-[11px] font-semibold text-[var(--brand-primary-dark)] hover:underline"
                      >
                        Lihat Semua →
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {(dashboardData.recentBookings || []).slice(0, 4).length > 0 ? (
                        dashboardData.recentBookings.slice(0, 4).map((b) => (
                          <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 tabular-nums text-[10px] font-bold border border-slate-200 shrink-0">
                                {b.booking_code}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">{b.movie_title}</div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {b.customer_name} • {b.studio_name} ({b.seat_count} kursi)
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-sans font-bold text-slate-900 tabular-nums">
                                Rp {Number(b.total_amount || 0).toLocaleString("id-ID")}
                              </div>
                              <span className={`text-[9px] tabular-nums font-bold uppercase ${b.status === "PAID" ? "text-emerald-700" : b.status === "PENDING" ? "text-amber-700" : "text-rose-600"
                                }`}>
                                {b.status}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-6 text-center text-xs text-slate-400">Belum ada booking tercatat</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column (1/3 width on desktop) */}
                <div className="space-y-5">
                  {/* 4. Live Stock & Sales Wave Chart (Real DB) */}
                  <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Tren Penjualan</h3>
                    </div>

                    <span className="text-[11px] tabular-nums text-slate-400 block -mt-2">
                      {selectedDate
                        ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
                        : "-"}
                    </span>

                    {/* 2 Real DB Stat Counters */}
                    <div className="grid grid-cols-2 gap-2 py-1 text-center bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                      <div>
                        <div className="text-xl font-black font-sans text-slate-900 tabular-nums">
                          {salesFreq === "DAY" ? (metrics.todayTicketsSold || 0) : (metrics.totalTicketsSold || 0)}
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {salesFreq === "DAY" ? "Terjual (Hari Ini)" : "Terjual"}
                        </span>
                      </div>
                      <div>
                        <div className="text-xl font-black font-sans text-slate-900 tabular-nums">
                          {salesFreq === "DAY" ? (metrics.availableStockToday || 0) : (metrics.availableStockAll || 0)}
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {salesFreq === "DAY" ? "Sisa (Hari Ini)" : "Sisa Kursi"}
                        </span>
                      </div>
                    </div>

                    {/* Wave Line Chart in Emerald Green (Real DB) */}
                    <div className="pt-2">
                      <div className="w-full h-24 relative">
                        <svg className="w-full h-full overflow-visible" viewBox="0 0 280 80" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--brand-primary-dark)" stopOpacity="0.25" />
                              <stop offset="100%" stopColor="var(--brand-primary-dark)" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path d={salesWave.areaPath} fill="url(#emeraldGradient)" />
                          <path
                            d={salesWave.linePath}
                            stroke="var(--brand-primary-dark)"
                            strokeWidth="2.5"
                            fill="none"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>

                      {/* Dynamic Axis Labels */}
                      <div className="flex justify-between text-[9px] tabular-nums text-slate-400 pt-2 border-t border-slate-100 tabular-nums">
                        {salesWave.points.map((pt, i) => (
                          <span key={i} title={`${pt.label}: ${pt.value} order (Rp ${Number(pt.revenue).toLocaleString("id-ID")})`}>
                            {pt.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Filter Frequency Pills: Yearly, Monthly, Day */}
                    <div className="flex items-center justify-center gap-1.5 pt-1">
                      {["Yearly", "Monthly", "Day"].map((f) => (
                        <button
                          key={f}
                          onClick={() => setSalesFreq(f.toUpperCase())}
                          className={`px-3 py-1 rounded-full text-[11px] font-medium transition ${salesFreq === f.toUpperCase()
                            ? "bg-[var(--brand-primary-muted)] text-white font-bold shadow-2xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 5. Top Film Box Office (Real DB) */}
                  <div className="rounded-2xl bg-white p-5 border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900 tracking-tight">Film Terlaris</h4>
                      <span className="text-[10px] tabular-nums text-slate-400">Box Office</span>
                    </div>
                    {dashboardData.topProducts && dashboardData.topProducts.length > 0 ? (
                      <ol className="space-y-2.5 text-xs text-slate-700">
                        {dashboardData.topProducts.slice(0, 4).map((prod, idx) => (
                          <li key={prod.id} className="flex items-center justify-between gap-2" title={`${prod.title} (${prod.tickets_sold} tiket)`}>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-5 h-5 rounded-md bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] font-bold tabular-nums text-[10px] flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <span className="truncate font-semibold text-slate-800">{prod.title}</span>
                            </div>
                            <span className="text-[11px] font-sans font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100 tabular-nums shrink-0">
                              {prod.tickets_sold} tiket
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-[11px] text-slate-400">Belum ada data penjualan</p>
                    )}
                  </div>
                </div>
              </div>
              </div>
            )}

            {/* TAB: JADWAL TAYANG (TIMETABLE & DRAG-AND-DROP) */}
            {activeTab === "schedules" && dashboardData && (
              <div className="space-y-4">
                {/* Controls Bar: Date Switcher, Cinema Filter, View Toggle, Add Button */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 pb-3 border-b border-zinc-200">
                  {/* Date Navigator & Branch Selector */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-zinc-200/90 shadow-2xs">
                      <button
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setDate(d.getDate() - 1);
                          setSelectedDate(d.toISOString().split("T")[0]);
                        }}
                        className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition"
                        title="Hari Sebelumnya"
                        aria-label="Hari Sebelumnya"
                      >
                        <IconChevronLeft className="w-3.5 h-3.5" />
                      </button>

                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="px-2 py-1 tabular-nums text-xs text-zinc-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-amber-500 rounded"
                      />

                      <button
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setDate(d.getDate() + 1);
                          setSelectedDate(d.toISOString().split("T")[0]);
                        }}
                        className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition"
                        title="Hari Berikutnya"
                        aria-label="Hari Berikutnya"
                      >
                        <IconChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => setSelectedDate(new Date().toISOString().split("T")[0])}
                        className="px-2.5 py-1 text-[11px] text-zinc-600 hover:text-zinc-900 font-medium rounded-lg hover:bg-zinc-100 transition border-l border-zinc-100"
                      >
                        Hari ini
                      </button>
                    </div>

                    {/* Branch Scope or Selector */}
                    {isAdmin && dashboardData?.cinemas && dashboardData.cinemas.length > 0 ? (
                      <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-200">
                        <span className="text-zinc-500 font-medium text-[11px]">Cabang:</span>
                        <select
                          value={selectedCinemaId}
                          onChange={(e) => setSelectedCinemaId(e.target.value)}
                          className="px-2.5 py-1.5 border border-zinc-200 rounded-xl font-medium text-xs bg-white text-zinc-800 focus:outline-none focus:border-amber-500 shadow-2xs"
                        >
                          <option value="ALL">Semua Bioskop ({dashboardData.cinemas.length} Cabang)</option>
                          {dashboardData.cinemas.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.city})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : isCinemaOfficer ? (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200/80 rounded-xl text-amber-900 font-medium text-xs shadow-2xs">
                        <IconBuilding className="w-3.5 h-3.5 text-amber-700" />
                        <span>Cabang: {dashboardData?.cinemas?.[0]?.name || `${BRAND.brandName} Grand Mall`} (Pengatur Jadwal)</span>
                      </div>
                    ) : isOutletStaff ? (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200/80 rounded-xl text-blue-900 font-medium text-xs shadow-2xs">
                        <IconBuilding className="w-3.5 h-3.5 text-blue-700" />
                        <span>Pos Layanan: {dashboardData?.cinemas?.[0]?.name || `${BRAND.brandName} Grand Mall`}</span>
                      </div>
                    ) : null}
                  </div>

                  {/* View Mode & Add Action */}
                  <div className="flex items-center gap-2">
                    <div className="flex bg-zinc-100 p-0.5 rounded-xl border border-zinc-200/80">
                      <button
                        onClick={() => setTimetableMode("grid")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${timetableMode === "grid"
                          ? "bg-white text-zinc-900 shadow-xs"
                          : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Timetable Visual
                      </button>
                      <button
                        onClick={() => setTimetableMode("table")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${timetableMode === "table"
                          ? "bg-white text-zinc-900 shadow-xs"
                          : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Daftar Tabel
                      </button>
                    </div>

                    <button
                      onClick={handleExportSchedules}
                      className="px-3 py-1.5 bg-white hover:bg-zinc-50 border border-zinc-200/90 text-zinc-700 rounded-xl font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shadow-2xs hover:border-zinc-300 transition"
                      title="Ekspor Jadwal Tayang ke Excel (.xlsx)"
                    >
                      <IconDownload className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="hidden sm:inline">Ekspor Jadwal (.xlsx)</span>
                      <span className="sm:hidden">.xlsx</span>
                    </button>

                    {!isScheduleReadOnly ? (
                      <div className="flex items-center gap-2">
                        {daySchedules.length > 0 && (
                          <button
                            type="button"
                            onClick={handleCopyDayToWeek}
                            disabled={isCopyingWeek}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-2xs transition active:scale-95 disabled:opacity-50"
                            title="Salin seluruh jadwal hari ini ke 6 hari berikutnya (1 minggu)"
                          >
                            <IconCalendar className="w-3.5 h-3.5 text-amber-700" />
                            <span>{isCopyingWeek ? "Menyalin..." : "Salin ke 7 Hari"}</span>
                          </button>
                        )}
                        <button
                          onClick={() => openScheduleModal()}
                          className="px-3.5 py-1.5 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95"
                        >
                          <IconPlus className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Tambah Jadwal</span>
                        </button>
                      </div>
                    ) : isAdmin && String(selectedCinemaId) === "ALL" ? (
                      <span className="px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl font-semibold text-[11px] flex items-center gap-1.5 whitespace-nowrap">
                        <span>Mode Pantau • Pilih cabang untuk atur jadwal</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Draggable Movie Palette (Only when branch is editable) */}
                {!isScheduleReadOnly && timetableMode === "grid" && (
                  <div className="border border-zinc-200/80 rounded-2xl p-4 bg-white shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <IconClapper className="w-4 h-4 text-[var(--brand-primary-dark)]" />
                        <span className="text-xs font-bold text-slate-900">
                          Katalog Film
                        </span>
                        <span className="text-[11px] text-slate-400 hidden md:inline">
                          (Klik film untuk Quick-Add atau tarik ke slot)
                        </span>
                      </div>

                      {/* Multi-Day Repeat Selector for Drag & Drop */}
                      <div className="flex items-center gap-1 bg-[var(--brand-primary-soft)] p-1 rounded-xl border border-[var(--brand-primary-border)] w-fit">
                        <span className="text-[10px] font-semibold text-slate-500 px-1.5">Terapkan:</span>
                        {[1, 3, 7, 14].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDragRepeatDays(d)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${dragRepeatDays === d
                              ? "bg-[var(--brand-primary-dark)] text-white shadow-2xs"
                              : "text-slate-600 hover:text-slate-900 hover:bg-white"
                              }`}
                          >
                            {d === 1 ? "1 Hari" : `${d} Hari`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {dashboardData.movies
                        .filter((m) => !m.status || m.status === "NOW_SHOWING" || m.status === "ADVANCE")
                        .map((m) => (
                          <div
                            key={m.id}
                            draggable={true}
                            onDragStart={(e) => {
                              setDraggedMovie(m);
                              setDraggedSchedule(null);
                              if (e.dataTransfer) {
                                e.dataTransfer.setData("text/plain", JSON.stringify({ type: "MOVIE", id: m.id }));
                                e.dataTransfer.effectAllowed = "copyMove";
                              }
                            }}
                            onDragEnd={() => setDraggedMovie(null)}
                            onClick={() => setQuickScheduleMovie(m)}
                            className="px-3 py-1.5 bg-zinc-50 hover:bg-amber-50/50 border border-zinc-200 rounded-xl shadow-2xs hover:border-amber-400 cursor-pointer flex items-center gap-2 transition select-none group"
                            title="Klik untuk Quick-Add jadwal, atau tarik ke studio"
                          >
                            <div className="w-1.5 h-3 flex flex-col justify-between py-0.5 opacity-40 group-hover:opacity-100">
                              <span className="w-1 h-1 bg-zinc-500 rounded-full" />
                              <span className="w-1 h-1 bg-zinc-500 rounded-full" />
                            </div>
                            <span className="font-semibold text-zinc-900 text-xs">{m.title}</span>
                            <span className="text-[10px] text-zinc-500 tabular-nums tabular-nums px-1.5 py-0.5 bg-zinc-200/70 rounded">
                              {m.duration_minutes}m
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* GLOBAL MONITORING / BRANCH SELECTOR FOR ADMIN WHEN "ALL" IS SELECTED */}
                {isAdmin && String(selectedCinemaId) === "ALL" && timetableMode === "grid" ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {dashboardData.cinemas?.map((cinema) => {
                        const branchStudios = dashboardData.studios?.filter(
                          (st) => Number(st.cinema_id) === Number(cinema.id)
                        ) || [];
                        const branchSchedules = daySchedules.filter(
                          (s) => Number(s.cinema_id) === Number(cinema.id)
                        );

                        return (
                          <button
                            key={cinema.id}
                            type="button"
                            onClick={() => {
                              setSelectedCinemaId(String(cinema.id));
                              setSelectedStudioTab("FIRST");
                            }}
                            className="text-left p-5 rounded-2xl bg-white border border-[var(--brand-primary-border)] hover:border-[var(--brand-primary-dark)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] hover:shadow-md transition-all duration-200 group space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="inline-block text-[10px] tabular-nums font-bold px-2 py-0.5 rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] mb-1.5">
                                  {cinema.city || "JABODETABEK"}
                                </span>
                                <h3 className="font-bold text-slate-900 text-sm group-hover:text-[var(--brand-primary-dark)] transition">
                                  {cinema.name}
                                </h3>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-sans font-bold text-[11px] tabular-nums">
                                {branchSchedules.length} Tayang
                              </span>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                              <span className="text-slate-500 tabular-nums text-[11px]">
                                {branchStudios.length} Studio
                              </span>
                              <span className="font-bold text-[var(--brand-primary-dark)] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                <span>Kelola Jadwal</span>
                                <IconChevronRight className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Read-Only Global Schedule Summary for Selected Date */}
                    {daySchedules.length > 0 && (
                      <div className="rounded-2xl bg-white border border-[var(--brand-primary-border)] overflow-hidden shadow-xs">
                        <div className="px-4 py-3 bg-[var(--brand-primary-soft)] border-b border-[var(--brand-primary-border)] flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">
                            Pantauan Tayang Hari Ini ({daySchedules.length} Sesi)
                          </span>
                          <span className="text-[10px] tabular-nums text-slate-500">{selectedDate}</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {daySchedules.slice(0, 12).map((s) => (
                            <div key={s.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="tabular-nums font-bold text-[var(--brand-primary-dark)] tabular-nums shrink-0">
                                  {s.start_time.slice(0, 5)} WIB
                                </span>
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-900 block truncate">{s.movie_title}</span>
                                  <span className="text-[10px] text-slate-500 block">
                                    {s.cinema_name} • {s.studio_name}
                                  </span>
                                </div>
                              </div>
                              <span className="font-sans font-bold text-slate-800 tabular-nums shrink-0">
                                Rp {Number(s.base_price).toLocaleString("id-ID")}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* STUDIO TABS SELECTOR (PENGATURAN JADWAL PER STUDIO) */}
                    {displayedStudios.length > 0 && timetableMode === "grid" && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-1.5 bg-zinc-100/80 rounded-xl border border-zinc-200">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {displayedStudios.map((st) => {
                            const isActive =
                              currentActiveStudio &&
                              String(currentActiveStudio.id) === String(st.id) &&
                              selectedStudioTab !== "ALL";
                            const studioSchedulesCount = daySchedules.filter(
                              (s) => Number(s.studio_id) === Number(st.id)
                            ).length;

                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => setSelectedStudioTab(String(st.id))}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${isActive
                                  ? "bg-white text-slate-900 shadow-xs border border-slate-200/90"
                                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                                  }`}
                              >
                                <span
                                  className={`w-2 h-2 rounded-full ${st.studio_type === "VIPOLOS"
                                    ? "bg-purple-500"
                                    : st.studio_type === "MACRO_POLOS"
                                      ? "bg-amber-500"
                                      : "bg-amber-600"
                                    }`}
                                />
                                <span>{st.name}</span>
                                <span
                                  className={`text-[10px] tabular-nums px-1.5 py-0.2 rounded font-bold ${isActive
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "bg-slate-200/80 text-slate-600"
                                    }`}
                                >
                                  {studioSchedulesCount} Film
                                </span>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => setSelectedStudioTab("ALL")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${selectedStudioTab === "ALL"
                              ? "bg-slate-900 text-white shadow-xs"
                              : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                              }`}
                          >
                            Semua Studio (Grid Kolom)
                          </button>
                        </div>

                        {currentActiveStudio && selectedStudioTab !== "ALL" && (
                          <div className="flex items-center gap-2 text-[11px] text-slate-600 tabular-nums px-2">
                            <span className="font-semibold text-slate-800">
                              {currentActiveStudio.studio_type}
                            </span>
                            <span>•</span>
                            <span>{currentActiveStudio.total_capacity} Kursi</span>
                            {isAdmin && currentActiveStudio.cinema_name && (
                              <>
                                <span>•</span>
                                <span className="text-amber-700">{currentActiveStudio.cinema_name}</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TIMETABLE VIEW */}
                    {timetableMode === "grid" ? (
                      currentActiveStudio && selectedStudioTab !== "ALL" ? (
                        /* 1. DEDICATED SINGLE STUDIO TIMELINE VIEW (PER STUDIO TAB) */
                        <div className="border border-zinc-200/90 rounded-2xl overflow-hidden bg-white shadow-xs">
                          {/* Studio Subheader Detail */}
                          <div className="p-4 bg-zinc-50/90 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center font-bold text-amber-800 text-sm tabular-nums">
                                {currentActiveStudio.name.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <h3 className="font-bold text-zinc-900 text-sm flex items-center gap-2">
                                  <span>{currentActiveStudio.name}</span>
                                  <span className="text-[10px] tabular-nums font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
                                    {currentActiveStudio.studio_type}
                                  </span>
                                </h3>
                                <p className="text-[11px] text-zinc-500 tabular-nums mt-0.5 tabular-nums">
                                  {currentActiveStudio.total_capacity} Kursi Fisik • {daySchedules.filter((s) => Number(s.studio_id) === Number(currentActiveStudio.id)).length} Penayangan Terjadwal
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-zinc-500 font-medium">Tarif Dasar Standar:</span>
                              <span className="tabular-nums font-bold text-zinc-900 px-2.5 py-1 bg-white rounded-lg border border-zinc-200 tabular-nums shadow-2xs">
                                Rp {currentActiveStudio.studio_type === "VIPOLOS" ? "100.000" : currentActiveStudio.studio_type === "MACRO_POLOS" ? "75.000" : "40.000"}
                              </span>
                            </div>
                          </div>

                          {/* 5-Minute Column Continuous Timeline Matrix (Rows = Hours, Cols = 5-Min Increments) */}
                          <div className="overflow-x-auto">
                            <div className="min-w-[680px]">
                              {/* 5-Minute Column Header */}
                              <div className="flex items-center bg-[var(--brand-primary-soft)] border-b border-zinc-200 text-[10px] tabular-nums font-bold text-slate-500 select-none">
                                <div className="w-20 shrink-0 py-2.5 text-center border-r border-zinc-200 uppercase tracking-wider">
                                  Jam
                                </div>
                                <div className="flex-1 grid grid-cols-12 divide-x divide-zinc-200/70">
                                  {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                                    <div key={m} className="py-2.5 text-center tabular-nums">
                                      :{String(m).padStart(2, "0")}
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Hour Rows */}
                              <div className="divide-y divide-zinc-200/80">
                                {timelineHours.map((hour) => {
                                  const timeSlotStr = `${String(hour).padStart(2, "0")}:00`;
                                  const currentSlotMin = hour * 60;
                                  const nextSlotMin = currentSlotMin + 60;

                                  // All schedules for this studio overlapping [currentSlotMin, nextSlotMin)
                                  const overlappingSchedules = daySchedules.filter((s) => {
                                    if (Number(s.studio_id) !== Number(currentActiveStudio.id)) return false;
                                    const sStart = parseTimeToMinutes(s.start_time);
                                    const sEnd = parseTimeToMinutes(s.end_time);
                                    return sStart < nextSlotMin && sEnd > currentSlotMin;
                                  });

                                  return (
                                    <div key={hour} className="flex items-stretch min-h-[56px] bg-white">
                                      {/* Hour Label */}
                                      <div className="w-20 shrink-0 p-2 border-r border-zinc-200 flex flex-col justify-center items-center tabular-nums select-none bg-zinc-50/70">
                                        <span className="text-xs font-bold text-zinc-800 tabular-nums">{timeSlotStr}</span>
                                        <span className="text-[9px] text-zinc-400">WIB</span>
                                      </div>

                                      {/* 12 x 5-Minute Track + Continuous Movie Bars */}
                                      <div className="flex-1 relative min-h-[56px]">
                                        {/* Background 12 Clickable/Droppable 5-Minute Cells */}
                                        <div className="grid grid-cols-12 h-full min-h-[56px] divide-x divide-zinc-100">
                                          {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((minOffset) => {
                                            const cellMin = currentSlotMin + minOffset;
                                            const cellTimeStr = `${String(hour).padStart(2, "0")}:${String(minOffset).padStart(2, "0")}`;
                                            const isCellOccupied = overlappingSchedules.some((s) => {
                                              const sStart = parseTimeToMinutes(s.start_time);
                                              const sEnd = parseTimeToMinutes(s.end_time);
                                              return sStart <= cellMin && sEnd > cellMin;
                                            });

                                            return (
                                              <div
                                                key={minOffset}
                                                onDragEnter={(e) => {
                                                  if (!isScheduleReadOnly && !isCellOccupied) e.preventDefault();
                                                }}
                                                onDragOver={(e) => {
                                                  if (!isScheduleReadOnly) {
                                                    if (isCellOccupied) {
                                                      if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
                                                      return;
                                                    }
                                                    e.preventDefault();
                                                    if (e.dataTransfer) e.dataTransfer.dropEffect = draggedMovie ? "copy" : "move";
                                                  }
                                                }}
                                                onDrop={(e) => {
                                                  if (!isScheduleReadOnly) {
                                                    e.preventDefault();
                                                    if (isCellOccupied) {
                                                      showToast("warning", "Slot Terpakai", `Jam ${cellTimeStr} WIB sedang memutar film.`);
                                                      return;
                                                    }
                                                    handleDropOnSlot(currentActiveStudio.id, cellTimeStr, e);
                                                  }
                                                }}
                                                onClick={() => {
                                                  if (isScheduleReadOnly || isCellOccupied) return;
                                                  openScheduleModal(currentActiveStudio.id, cellTimeStr);
                                                }}
                                                className={`h-full flex items-center justify-center transition group ${isScheduleReadOnly || isCellOccupied
                                                  ? "bg-transparent"
                                                  : "hover:bg-emerald-50/80 cursor-pointer"
                                                  }`}
                                                title={isCellOccupied ? "Terpakai" : !isScheduleReadOnly ? `Klik atau drop untuk jam ${cellTimeStr} WIB` : cellTimeStr}
                                              >
                                                {!isScheduleReadOnly && !isCellOccupied && (
                                                  <span className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md bg-emerald-100 text-[var(--brand-primary-dark)] flex items-center justify-center pointer-events-none transition-all duration-150 scale-90 group-hover:scale-100">
                                                    <IconPlus className="w-3 h-3" />
                                                  </span>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>

                                        {/* Foreground Continuous Horizontal Movie Ribbons */}
                                        <div className="absolute inset-y-1.5 left-0 right-0 pointer-events-none">
                                          {overlappingSchedules.map((item) => {
                                            const sStart = parseTimeToMinutes(item.start_time);
                                            const sEnd = parseTimeToMinutes(item.end_time);
                                            const segStart = Math.max(sStart, currentSlotMin);
                                            const segEnd = Math.min(sEnd, nextSlotMin);
                                            const leftPct = ((segStart - currentSlotMin) / 60) * 100;
                                            const widthPct = ((segEnd - segStart) / 60) * 100;
                                            const isStartSeg = sStart >= currentSlotMin && sStart < nextSlotMin;
                                            const isEndSeg = sEnd <= nextSlotMin;

                                            return (
                                              <div
                                                key={`${item.id}-${hour}`}
                                                draggable={!isScheduleReadOnly}
                                                onDragStart={(e) => {
                                                  if (!isScheduleReadOnly) {
                                                    e.stopPropagation();
                                                    setDraggedSchedule(item);
                                                    setDraggedMovie(null);
                                                    if (e.dataTransfer) {
                                                      e.dataTransfer.setData("text/plain", JSON.stringify({ type: "SCHEDULE", id: item.id }));
                                                      e.dataTransfer.effectAllowed = "copyMove";
                                                    }
                                                  }
                                                }}
                                                onDragEnd={() => setDraggedSchedule(null)}
                                                onClick={(e) => e.stopPropagation()}
                                                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                                className={`pointer-events-auto absolute top-0 bottom-0 flex items-center justify-between px-3 overflow-hidden select-none transition ${isStartSeg
                                                  ? "bg-[var(--brand-primary-dark)] text-white border border-[var(--brand-primary-darker)] shadow-xs rounded-l-xl"
                                                  : "bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] border-y border-[var(--brand-primary-border)] rounded-l-none border-l-0"
                                                  } ${isEndSeg ? "rounded-r-xl border-r" : "rounded-r-none border-r-0"
                                                  } ${!isScheduleReadOnly
                                                    ? isStartSeg
                                                      ? "cursor-grab active:cursor-grabbing hover:bg-[#124A3B]"
                                                      : "cursor-grab active:cursor-grabbing hover:bg-[#D9ECE2]"
                                                    : ""
                                                  }`}
                                                title={`${item.movie_title} (${item.start_time.slice(0, 5)} - ${item.end_time.slice(0, 5)} WIB) • Rp ${Number(item.base_price).toLocaleString("id-ID")}`}
                                              >
                                                {isStartSeg ? (
                                                  <>
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                      <span className="font-bold text-xs text-white truncate">
                                                        {item.movie_title}
                                                      </span>
                                                      <span className="text-[10px] tabular-nums bg-white/15 text-emerald-100 px-2 py-0.5 rounded-full font-semibold shrink-0 hidden sm:inline tabular-nums">
                                                        {item.start_time.slice(0, 5)}–{item.end_time.slice(0, 5)}
                                                      </span>
                                                      <span className="text-[11px] font-sans font-bold text-emerald-200 shrink-0 hidden md:inline tabular-nums">
                                                        Rp {Number(item.base_price).toLocaleString("id-ID")}
                                                      </span>
                                                    </div>

                                                    {!isScheduleReadOnly && (
                                                      <div className="flex items-center gap-1 shrink-0 ml-2">
                                                        {deleteConfirmId === item.id ? (
                                                          <div className="flex items-center gap-1 z-20 bg-[#0F3F32] p-0.5 rounded-lg border border-white/20">
                                                            <button
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                executeDeleteSchedule(item.id, item.movie_title);
                                                              }}
                                                              className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px] hover:bg-rose-500"
                                                            >
                                                              Ya
                                                            </button>
                                                            <button
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                setDeleteConfirmId(null);
                                                              }}
                                                              className="px-1.5 py-0.5 rounded bg-white/15 text-white text-[10px] hover:bg-white/25"
                                                            >
                                                              ✕
                                                            </button>
                                                          </div>
                                                        ) : (
                                                          <div className="flex items-center gap-1">
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                openEditScheduleModal(item);
                                                              }}
                                                              className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/15 transition"
                                                              title="Edit jadwal"
                                                            >
                                                              <IconEdit className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                setDeleteConfirmId(item.id);
                                                              }}
                                                              className="text-white/80 hover:text-rose-200 p-1.5 rounded-lg hover:bg-rose-500/30 transition"
                                                              title="Hapus jadwal"
                                                            >
                                                              <IconTrash className="w-3.5 h-3.5" />
                                                            </button>
                                                          </div>
                                                        )}
                                                      </div>
                                                    )}
                                                  </>
                                                ) : (
                                                  <div className="flex items-center justify-between w-full gap-2 min-w-0">
                                                    <div className="flex-1 border-t border-dashed border-[var(--brand-primary-dark)]/35" />
                                                    {isEndSeg && (
                                                      <span className="text-[10px] tabular-nums font-bold text-[var(--brand-primary-dark)] bg-white/80 border border-[var(--brand-primary-border)] px-2 py-0.5 rounded-full shrink-0 tabular-nums">
                                                        Selesai {item.end_time.slice(0, 5)}
                                                      </span>
                                                    )}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* 2. ALL STUDIOS MULTI-COLUMN OVERVIEW GRID */
                        <div className="border border-zinc-200/90 rounded-2xl overflow-hidden bg-white shadow-xs overflow-x-auto">
                          <div style={{ minWidth: `${Math.max(displayedStudios.length * 200 + 80, 720)}px` }}>
                            {/* Studio Columns Header */}
                            <div
                              className="bg-zinc-50 border-b border-zinc-200 text-center font-semibold text-xs py-3"
                              style={{
                                display: "grid",
                                gridTemplateColumns: `80px repeat(${Math.max(displayedStudios.length, 1)}, minmax(180px, 1fr))`,
                              }}
                            >
                              <div className="text-zinc-500 tabular-nums text-[11px] flex items-center justify-center font-bold">
                                Waktu
                              </div>
                              {displayedStudios.length === 0 ? (
                                <div className="text-zinc-400 py-1">Tidak ada studio</div>
                              ) : (
                                displayedStudios.map((st) => (
                                  <div key={st.id} className="text-zinc-900 px-3 text-left sm:text-center">
                                    <span className="font-bold truncate block text-xs">{st.name}</span>
                                    <span className="text-[10px] text-zinc-500 font-normal block tabular-nums truncate tabular-nums">
                                      {st.studio_type} • {st.total_capacity} Kursi
                                      {isAdmin && selectedCinemaId === "ALL" && st.cinema_name ? ` • ${st.cinema_name}` : ""}
                                    </span>
                                  </div>
                                ))
                              )}
                            </div>

                            {/* Timeline Grid Rows */}
                            <div className="divide-y divide-zinc-100">
                              {timelineHours.map((hour) => {
                                const timeSlotStr = `${String(hour).padStart(2, "0")}:00`;

                                return (
                                  <div
                                    key={hour}
                                    className="min-h-[60px]"
                                    style={{
                                      display: "grid",
                                      gridTemplateColumns: `80px repeat(${Math.max(displayedStudios.length, 1)}, minmax(180px, 1fr))`,
                                    }}
                                  >
                                    {/* Hour Axis */}
                                    <div className="p-2 border-r border-zinc-100 text-zinc-500 tabular-nums text-[11px] text-center select-none bg-zinc-50/50 flex items-center justify-center font-semibold tabular-nums">
                                      {timeSlotStr}
                                    </div>

                                    {/* Studio Slot Cells */}
                                    {displayedStudios.map((studio) => {
                                      const currentSlotMin = hour * 60;
                                      const nextSlotMin = currentSlotMin + 60;

                                      const slotSchedules = daySchedules.filter((s) => {
                                        if (Number(s.studio_id) !== Number(studio.id)) return false;
                                        const startMin = parseTimeToMinutes(s.start_time);
                                        return startMin >= currentSlotMin && startMin < nextSlotMin;
                                      });

                                      const ongoingSchedule = daySchedules.find((s) => {
                                        if (Number(s.studio_id) !== Number(studio.id)) return false;
                                        const startMin = parseTimeToMinutes(s.start_time);
                                        const endMin = parseTimeToMinutes(s.end_time);
                                        return startMin < currentSlotMin && endMin > currentSlotMin;
                                      });

                                      const ongoingEndMin = ongoingSchedule ? parseTimeToMinutes(ongoingSchedule.end_time) : 0;
                                      const isFullHourBlocked = Boolean(ongoingSchedule && ongoingEndMin >= nextSlotMin);
                                      const isPartialOngoing = Boolean(ongoingSchedule && ongoingEndMin > currentSlotMin && ongoingEndMin < nextSlotMin);
                                      const nextFreeTimeStr = isPartialOngoing ? minutesToTimeStr(ongoingEndMin) : timeSlotStr;

                                      return (
                                        <div
                                          key={studio.id}
                                          onDragEnter={(e) => {
                                            if (!isScheduleReadOnly && !isFullHourBlocked) e.preventDefault();
                                          }}
                                          onDragOver={(e) => {
                                            if (!isScheduleReadOnly) {
                                              if (isFullHourBlocked) {
                                                if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
                                                return;
                                              }
                                              e.preventDefault();
                                              if (e.dataTransfer) e.dataTransfer.dropEffect = draggedMovie ? "copy" : "move";
                                            }
                                          }}
                                          onDrop={(e) => {
                                            if (!isScheduleReadOnly) {
                                              e.preventDefault();
                                              if (isFullHourBlocked) {
                                                showToast(
                                                  "warning",
                                                  "Auditorium Terpakai",
                                                  `Studio ${studio.name} sedang memutar "${ongoingSchedule.movie_title}" hingga pukul ${ongoingSchedule.end_time.slice(0, 5)} WIB.`
                                                );
                                                return;
                                              }
                                              handleDropOnSlot(studio.id, nextFreeTimeStr, e);
                                            }
                                          }}
                                          onClick={() => {
                                            if (isScheduleReadOnly) return;
                                            if (isFullHourBlocked) {
                                              showToast(
                                                "warning",
                                                "Studio Sedang Tayang",
                                                `Studio ${studio.name} masih memutar "${ongoingSchedule.movie_title}" hingga pukul ${ongoingSchedule.end_time.slice(0, 5)} WIB.`
                                              );
                                              return;
                                            }
                                            if (slotSchedules.length === 0) {
                                              openScheduleModal(studio.id, nextFreeTimeStr);
                                            }
                                          }}
                                          className={`p-1.5 border-r border-zinc-100 last:border-r-0 transition relative min-h-[60px] space-y-1 ${isScheduleReadOnly
                                            ? "bg-white"
                                            : isFullHourBlocked
                                              ? "bg-zinc-50/70 cursor-not-allowed"
                                              : "hover:bg-amber-50/20 cursor-pointer group bg-white"
                                            }`}
                                        >
                                          {slotSchedules.map((item) => (
                                            <div
                                              key={item.id}
                                              draggable={!isScheduleReadOnly}
                                              onDragStart={(e) => {
                                                if (!isScheduleReadOnly) {
                                                  e.stopPropagation();
                                                  setDraggedSchedule(item);
                                                  setDraggedMovie(null);
                                                  if (e.dataTransfer) {
                                                    e.dataTransfer.setData("text/plain", JSON.stringify({ type: "SCHEDULE", id: item.id }));
                                                    e.dataTransfer.effectAllowed = "copyMove";
                                                  }
                                                }
                                              }}
                                              onDragEnd={() => setDraggedSchedule(null)}
                                              onClick={(e) => e.stopPropagation()}
                                              className={`p-2 rounded-lg bg-[#18181B] text-white shadow-xs border border-zinc-800 text-[11px] space-y-1 relative select-none transition ${!isScheduleReadOnly
                                                ? "cursor-grab active:cursor-grabbing hover:border-amber-400"
                                                : ""
                                                }`}
                                              title={!isScheduleReadOnly ? "Geser (drag) untuk memindahkan jam/studio secara instan" : undefined}
                                            >
                                              <div className="flex justify-between items-start gap-1">
                                                <span className="font-bold truncate text-xs" title={item.movie_title}>
                                                  {item.movie_title}
                                                </span>
                                                {!isScheduleReadOnly && (
                                                  deleteConfirmId === item.id ? (
                                                    <div className="flex items-center gap-1 z-10 bg-zinc-900 p-0.5 rounded border border-zinc-700">
                                                      <button
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          executeDeleteSchedule(item.id, item.movie_title);
                                                        }}
                                                        className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px] hover:bg-rose-500 shadow-xs"
                                                        title="Konfirmasi hapus"
                                                      >
                                                        Ya
                                                      </button>
                                                      <button
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          setDeleteConfirmId(null);
                                                        }}
                                                        className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px] hover:bg-zinc-700"
                                                        title="Batal"
                                                      >
                                                        <IconClose className="w-2.5 h-2.5" />
                                                      </button>
                                                    </div>
                                                  ) : (
                                                    <button
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setDeleteConfirmId(item.id);
                                                      }}
                                                      className="text-zinc-400 hover:text-rose-400 p-0.5 rounded transition"
                                                      title="Hapus jadwal"
                                                    >
                                                      <IconTrash className="w-3 h-3" />
                                                    </button>
                                                  )
                                                )}
                                              </div>

                                              <div className="flex justify-between items-center text-[10px] text-zinc-300">
                                                <span className="text-amber-400 tabular-nums tabular-nums">
                                                  {item.start_time.slice(0, 5)} - {item.end_time.slice(0, 5)}
                                                </span>
                                                <span className="font-sans font-bold text-white tabular-nums">Rp {Number(item.base_price).toLocaleString("id-ID")}</span>
                                              </div>

                                              {isScheduleReadOnly && (
                                                <div className="text-[10px] text-emerald-300 font-medium pt-0.5 tabular-nums">
                                                  ● Info Tayang Penonton
                                                </div>
                                              )}
                                            </div>
                                          ))}

                                          {!isScheduleReadOnly && slotSchedules.length === 0 && isFullHourBlocked && (
                                            <div
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                showToast(
                                                  "warning",
                                                  "Studio Terpakai",
                                                  `Studio ${studio.name} sedang memutar "${ongoingSchedule.movie_title}" hingga ${ongoingSchedule.end_time.slice(0, 5)} WIB.`
                                                );
                                              }}
                                              className="w-full h-full min-h-[46px] rounded-lg border border-zinc-200/90 bg-zinc-100/85 p-1.5 flex flex-col justify-center text-[10px] text-zinc-600 select-none cursor-not-allowed hover:bg-zinc-200/60 transition shadow-2xs"
                                              title={`Studio sedang memutar "${ongoingSchedule.movie_title}" hingga ${ongoingSchedule.end_time.slice(0, 5)} WIB`}
                                            >
                                              <div className="flex items-center gap-1 font-semibold text-zinc-800 truncate">
                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                                                <span className="truncate">{ongoingSchedule.movie_title}</span>
                                              </div>
                                              <div className="flex items-center justify-between text-[9px] tabular-nums text-zinc-500 mt-0.5 tabular-nums">
                                                <span>s/d {ongoingSchedule.end_time.slice(0, 5)}</span>
                                                <span className="text-amber-800 font-bold bg-amber-100 border border-amber-300/70 px-1 rounded">TERPAKAI</span>
                                              </div>
                                            </div>
                                          )}

                                          {!isScheduleReadOnly && slotSchedules.length === 0 && isPartialOngoing && (
                                            <div className="space-y-1">
                                              <div className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] tabular-nums text-amber-800 flex items-center justify-between">
                                                <span className="truncate">{ongoingSchedule.movie_title}</span>
                                                <span className="font-bold shrink-0">s/d {nextFreeTimeStr}</span>
                                              </div>
                                              <div className="w-full py-1 rounded border border-dashed border-emerald-300 bg-emerald-50/40 text-emerald-800 text-[10px] font-semibold flex items-center justify-center gap-1 group-hover:bg-emerald-100/60 transition">
                                                <IconPlus className="w-2.5 h-2.5" />
                                                <span>Mulai {nextFreeTimeStr}</span>
                                              </div>
                                            </div>
                                          )}

                                          {!isScheduleReadOnly && slotSchedules.length === 0 && !ongoingSchedule && (
                                            <div className="w-full h-full flex items-center justify-center opacity-0 group-hover:opacity-100 text-amber-700 text-[10px] font-medium transition gap-1">
                                              <IconPlus className="w-3 h-3" />
                                              <span>Jadwalkan</span>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )
                    ) : (
                      /* TABLE VIEW */
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <table className="w-full text-left">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px]">
                            <tr>
                              <th className="py-2.5 px-4 font-semibold">Film</th>
                              <th className="py-2.5 px-4 font-semibold">Studio</th>
                              <th className="py-2.5 px-4 font-semibold">Jam Tayang</th>
                              <th className="py-2.5 px-4 font-semibold">Harga</th>
                              <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-[11px]">
                            {paginatedSchedules.length > 0 ? (
                              paginatedSchedules.map((s) => (
                                <tr key={s.id} className="hover:bg-slate-50/60">
                                  <td className="py-2.5 px-4 font-medium text-slate-900 text-xs">
                                    {s.movie_title}
                                  </td>
                                  <td className="py-2.5 px-4 text-slate-700">{s.studio_name}</td>
                                  <td className="py-2.5 px-4 tabular-nums text-slate-900 tabular-nums">
                                    {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                                  </td>
                                  <td className="py-2.5 px-4 tabular-nums text-slate-900 tabular-nums">
                                    Rp {Number(s.base_price).toLocaleString("id-ID")}
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    {!isScheduleReadOnly ? (
                                      deleteConfirmId === s.id ? (
                                        <div className="flex items-center justify-end gap-1.5">
                                          <span className="text-[10px] text-red-600 font-medium">Hapus?</span>
                                          <button
                                            onClick={() => executeDeleteSchedule(s.id, s.movie_title)}
                                            className="px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[10px] hover:bg-red-700 shadow-xs"
                                          >
                                            Ya
                                          </button>
                                          <button
                                            onClick={() => setDeleteConfirmId(null)}
                                            className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] hover:bg-slate-300"
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="inline-flex items-center justify-end gap-2.5">
                                          <button
                                            type="button"
                                            onClick={() => openEditScheduleModal(s)}
                                            className="text-[var(--brand-primary-dark)] hover:underline font-semibold"
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setDeleteConfirmId(s.id)}
                                            className="text-red-700 hover:underline font-medium"
                                          >
                                            Hapus
                                          </button>
                                        </div>
                                      )
                                    ) : (
                                      <span className="text-teal-700 font-medium">Aktif di Gate</span>
                                    )}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-slate-400">
                                  Belum ada jadwal penayangan pada tanggal {selectedDate}.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                        <PaginationBar
                          page={schedulePage}
                          pageSize={PAGE_SIZE}
                          totalCount={daySchedules.length}
                          onPageChange={setSchedulePage}
                          label="jadwal"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* SCHEDULE MODAL (WITH LIVE COLLISION DETECTION) */}
            {scheduleModalOpen && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-white border border-zinc-200/90 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                    <div>
                      <h3 className="font-bold text-zinc-900 text-sm">
                        {editingScheduleId ? "Edit Jadwal Penayangan" : "Tambah Jadwal Penayangan"}
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        Sistem otomatis mencegah tabrakan durasi film di studio yang sama.
                      </p>
                    </div>
                    <button
                      onClick={() => setScheduleModalOpen(false)}
                      className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition"
                      aria-label="Tutup modal"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Collision Warning Banner */}
                  {collisionWarning ? (
                    <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-rose-900 text-xs font-medium space-y-1">
                      <div className="font-bold text-rose-950 flex items-center gap-1.5">
                        <IconAlert className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Tabrakan Jadwal Terdeteksi!</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">{collisionWarning}</p>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-xl text-emerald-900 text-[11px] font-medium flex items-center gap-1.5">
                      <IconCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="tabular-nums">Slot aman • Siap dijadwalkan</span>
                    </div>
                  )}

                  <form onSubmit={handleSaveSchedule} className="space-y-3.5">
                    {/* Movie Selection */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Pilih Film
                      </label>
                      <select
                        value={scheduleForm.movieId}
                        onChange={(e) => updateScheduleForm("movieId", e.target.value)}
                        className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 bg-white"
                        required
                      >
                        {dashboardData.movies.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title} ({m.duration_minutes}m • {m.age_rating})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Studio Selection */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Studio
                      </label>
                      <select
                        value={scheduleForm.studioId}
                        onChange={(e) => updateScheduleForm("studioId", e.target.value)}
                        className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 bg-white"
                        required
                      >
                        {(displayedStudios.length > 0 ? displayedStudios : dashboardData.studios).map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name} ({st.studio_type} • {st.total_capacity} Kursi{isAdmin && st.cinema_name ? ` • ${st.cinema_name}` : ""})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Date & Times */}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={scheduleForm.showDate}
                          onChange={(e) => updateScheduleForm("showDate", e.target.value)}
                          className="w-full px-2.5 py-2 border border-zinc-200 rounded-xl text-xs tabular-nums bg-zinc-50/50"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Mulai
                        </label>
                        <input
                          type="time"
                          value={scheduleForm.startTime}
                          onChange={(e) => updateScheduleForm("startTime", e.target.value)}
                          className="w-full px-2.5 py-2 border border-zinc-200 rounded-xl text-xs tabular-nums bg-zinc-50/50"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Selesai
                        </label>
                        <input
                          type="time"
                          value={scheduleForm.endTime}
                          onChange={(e) => updateScheduleForm("endTime", e.target.value)}
                          className="w-full px-2.5 py-2 border border-zinc-200 rounded-xl text-xs tabular-nums bg-zinc-100/70"
                          required
                        />
                      </div>
                    </div>

                    {/* Repeat Days (Add mode only) */}
                    {!editingScheduleId && (
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Ulangi Jadwal
                        </label>
                        <select
                          value={scheduleForm.repeatDays || 1}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, repeatDays: Number(e.target.value) })}
                          className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs bg-white focus:outline-none focus:border-[var(--brand-primary-dark)]"
                        >
                          <option value={1}>1 Hari (Tanggal ini)</option>
                          <option value={3}>3 Hari berturut-turut</option>
                          <option value={7}>7 Hari (1 Minggu)</option>
                          <option value={14}>14 Hari (2 Minggu)</option>
                        </select>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setScheduleModalOpen(false)}
                        className="px-3.5 py-2 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingSchedule || Boolean(collisionWarning)}
                        className="px-4 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition active:scale-95 shadow-xs"
                      >
                        {isSubmittingSchedule ? "Menyimpan..." : editingScheduleId ? "Simpan Perubahan" : "Simpan Jadwal"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* TAB: LAPORAN & REKAPITULASI TRANSAKSI (EXPORT EXCEL) */}
            {activeTab === "transactions" && (
              <div className="space-y-4">
                {/* Module Header & Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-zinc-200/90 rounded-2xl shadow-xs">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700">
                        <IconReceipt className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-base sm:text-lg font-black text-zinc-900 tracking-tight flex items-center gap-2">
                          <span>Transaksi</span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 tabular-nums text-[10px] font-bold">
                            {transactions.length} Data
                          </span>
                        </h2>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-500 tabular-nums">
                          <span className="text-[11px]">{txStartDate} → {txEndDate}</span>
                          <span className="text-zinc-300">•</span>
                          <span className="text-[11px] text-emerald-700 font-bold">{transactionsMeta.paidCount} Lunas</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={fetchTransactions}
                      disabled={transactionsLoading}
                      className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 active:scale-95 shadow-2xs"
                      title="Perbarui data transaksi"
                    >
                      <IconRefresh className={`w-3.5 h-3.5 ${transactionsLoading ? "animate-spin text-amber-600" : "text-zinc-500"}`} />
                      <span>Segarkan</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportExcel}
                      disabled={isExportingExcel || transactionsMeta.totalCount === 0}
                      className="px-4 py-2 bg-[var(--brand-accent)] hover:bg-[var(--brand-accent-hover)] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <IconDownload className="w-4 h-4" />
                      <span>{isExportingExcel ? "Mengekspor..." : "Ekspor Excel (.xlsx)"}</span>
                    </button>
                  </div>
                </div>

                {/* KPI Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                  {/* Total Revenue */}
                  <div className="p-4 bg-white border border-[var(--brand-primary-border)] rounded-2xl shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-1">
                    <div className="flex items-center justify-between text-zinc-500">
                      <span className="text-[10px] tabular-nums font-bold uppercase tracking-wider text-slate-500">
                        Total Pemasukan
                      </span>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Lunas
                      </span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black text-slate-900 font-sans tabular-nums tracking-tight">
                      Rp {Number(transactionsMeta.totalRevenue).toLocaleString("id-ID")}
                    </div>
                    <p className="text-[11px] text-slate-500 font-sans tabular-nums pt-0.5">
                      Rata-rata Rp {transactionsMeta.paidCount > 0 ? Math.round(transactionsMeta.totalRevenue / transactionsMeta.paidCount).toLocaleString("id-ID") : 0} / transaksi lunas
                    </p>
                  </div>

                  {/* Total Bookings */}
                  <div className="p-4 bg-white border border-[var(--brand-primary-border)] rounded-2xl shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-1">
                    <div className="flex items-center justify-between text-zinc-500">
                      <span className="text-[10px] tabular-nums font-bold uppercase tracking-wider text-slate-500">
                        Jumlah Transaksi
                      </span>
                      <span className="text-[10px] tabular-nums text-slate-400">Semua</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black text-slate-900 font-sans tabular-nums tracking-tight">
                      {transactionsMeta.totalCount} <span className="text-xs font-normal text-slate-500">Transaksi</span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-sans tabular-nums pt-0.5">
                      {transactionsMeta.paidCount} Lunas • {transactionsMeta.pendingCount} Menunggu Bayar
                      {Number(transactionsMeta.cancelledCount || 0) > 0 ? ` • ${transactionsMeta.cancelledCount} Batal/Gagal` : ""}
                    </p>
                  </div>

                  {/* Total Tickets Sold */}
                  <div className="p-4 bg-white border border-[var(--brand-primary-border)] rounded-2xl shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-1">
                    <div className="flex items-center justify-between text-zinc-500">
                      <span className="text-[10px] tabular-nums font-bold uppercase tracking-wider text-slate-500">
                        Total Tiket
                      </span>
                      <span className="w-2 h-2 rounded-full bg-[var(--brand-accent)]" />
                    </div>
                    <div className="text-lg sm:text-2xl font-black text-[var(--brand-accent)] font-sans tabular-nums tracking-tight">
                      {transactionsMeta.totalTickets} <span className="text-xs font-normal text-slate-500">Tiket</span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-sans tabular-nums pt-0.5">
                      Rata-rata {transactionsMeta.totalCount > 0 ? (transactionsMeta.totalTickets / transactionsMeta.totalCount).toFixed(1) : 0} tiket / transaksi
                    </p>
                  </div>

                  {/* Payment Success Rate */}
                  <div className="p-4 bg-white border border-[var(--brand-primary-border)] rounded-2xl shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-1">
                    <div className="flex items-center justify-between text-zinc-500">
                      <span className="text-[10px] tabular-nums font-bold uppercase tracking-wider text-slate-500">
                        Persentase Lunas
                      </span>
                      <span className="text-[10px] tabular-nums text-emerald-700 font-bold">Sukses</span>
                    </div>
                    <div className="text-lg sm:text-2xl font-black text-emerald-700 font-sans tabular-nums tracking-tight">
                      {transactionsMeta.totalCount > 0
                        ? `${Math.round((transactionsMeta.paidCount / transactionsMeta.totalCount) * 100)}%`
                        : "0%"}
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mt-1">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${transactionsMeta.totalCount > 0 ? Math.round((transactionsMeta.paidCount / transactionsMeta.totalCount) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 font-sans tabular-nums pt-0.5">
                      {transactionsMeta.paidCount} dari {transactionsMeta.totalCount} transaksi berhasil dibayar
                    </p>
                  </div>
                </div>

                {/* Filter & Date Range Bar */}
                <div className="p-4 sm:p-5 bg-white border border-zinc-200/90 rounded-2xl shadow-xs space-y-4">
                  {/* Row 1: Quick Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                    <div className="flex items-center gap-2 text-xs text-zinc-600 font-medium">
                      <span className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">Filter Cepat:</span>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { id: "TODAY", label: "Hari Ini" },
                          { id: "7_DAYS", label: "7 Hari" },
                          { id: "30_DAYS", label: "30 Hari / Sebulan" },
                          { id: "THIS_MONTH", label: "Bulan Berjalan" },
                          { id: "CUSTOM", label: "Kustom" },
                        ].map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleApplyTxPreset(p.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${txFilterPreset === p.id
                              ? "bg-[#18181B] text-white shadow-xs"
                              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                              }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <span className="text-[11px] text-zinc-500 tabular-nums tabular-nums bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-lg">
                      Periode: {txStartDate} s/d {txEndDate}
                    </span>
                  </div>

                  {/* Row 2: Filter Inputs Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    {/* Start Date */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Dari Tanggal
                      </label>
                      <input
                        type="date"
                        value={txStartDate}
                        onChange={(e) => {
                          setTxStartDate(e.target.value);
                          setTxFilterPreset("CUSTOM");
                        }}
                        className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs text-zinc-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none bg-zinc-50/50"
                      />
                    </div>

                    {/* End Date */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Sampai Tanggal
                      </label>
                      <input
                        type="date"
                        value={txEndDate}
                        onChange={(e) => {
                          setTxEndDate(e.target.value);
                          setTxFilterPreset("CUSTOM");
                        }}
                        className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs text-zinc-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none bg-zinc-50/50"
                      />
                    </div>

                    {/* Cinema Branch (Multi-tenant) */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Cabang Bioskop
                      </label>
                      {isCinemaOfficer ? (
                        <div className="px-3 py-2 bg-zinc-100 border border-zinc-200 rounded-xl text-xs text-zinc-700 font-medium truncate">
                          {currentUser?.cinemaName || "Cabang Anda"}
                        </div>
                      ) : (
                        <select
                          value={txCinemaFilter}
                          onChange={(e) => setTxCinemaFilter(e.target.value)}
                          className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs text-zinc-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none bg-white"
                        >
                          <option value="ALL">Semua Bioskop (Global)</option>
                          {dashboardData?.cinemas?.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.city})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Payment Status Filter */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Status Transaksi
                      </label>
                      <select
                        value={txStatusFilter}
                        onChange={(e) => setTxStatusFilter(e.target.value)}
                        className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs text-zinc-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none bg-white"
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="PAID">Lunas (PAID)</option>
                        <option value="PENDING">Menunggu (PENDING)</option>
                        <option value="CANCELLED">Batal (CANCELLED)</option>
                      </select>
                    </div>

                    {/* Keyword Search */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Pencarian
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Kode booking, nama..."
                          value={txSearch}
                          onChange={(e) => setTxSearch(e.target.value)}
                          className="w-full px-3 py-2 pl-8 border border-zinc-200 rounded-xl text-xs text-zinc-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none bg-white"
                        />
                        <IconSearch className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
                        {txSearch && (
                          <button
                            type="button"
                            onClick={() => setTxSearch("")}
                            className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-600"
                          >
                            <IconClose className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Transactions Data Table */}
                <div className="bg-white border border-zinc-200/90 rounded-2xl shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#121215] text-zinc-200 font-semibold border-b border-zinc-800 text-[11px] uppercase tracking-wider">
                          <th className="py-3 px-3 text-center w-10">No</th>
                          <th className="py-3 px-3">Kode Booking</th>
                          <th className="py-3 px-3">Waktu Transaksi</th>
                          <th className="py-3 px-3">Pelanggan</th>
                          <th className="py-3 px-3">Bioskop & Studio</th>
                          <th className="py-3 px-3">Film & Jam Tayang</th>
                          <th className="py-3 px-3 text-center">Kursi</th>
                          <th className="py-3 px-3 text-center">Metode</th>
                          <th className="py-3 px-3 text-right">Total Bayar</th>
                          <th className="py-3 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {transactionsLoading ? (
                          Array.from({ length: 8 }).map((_, skIdx) => (
                            <tr key={`tx-sk-${skIdx}`} className="animate-pulse">
                              <td className="py-3 px-3 text-center"><div className="h-3 w-5 mx-auto rounded bg-zinc-200" /></td>
                              <td className="py-3 px-3"><div className="h-5 w-24 rounded-lg bg-zinc-200" /></td>
                              <td className="py-3 px-3"><div className="h-3.5 w-20 rounded bg-zinc-200 mb-1" /><div className="h-2.5 w-14 rounded bg-zinc-100" /></td>
                              <td className="py-3 px-3"><div className="h-3.5 w-28 rounded bg-zinc-200 mb-1" /><div className="h-2.5 w-20 rounded bg-zinc-100" /></td>
                              <td className="py-3 px-3"><div className="h-3.5 w-32 rounded bg-zinc-200 mb-1" /><div className="h-2.5 w-24 rounded bg-zinc-100" /></td>
                              <td className="py-3 px-3"><div className="h-3.5 w-32 rounded bg-zinc-200 mb-1" /><div className="h-2.5 w-24 rounded bg-zinc-100" /></td>
                              <td className="py-3 px-3 text-center"><div className="h-3.5 w-12 mx-auto rounded bg-zinc-200" /></td>
                              <td className="py-3 px-3 text-center"><div className="h-5 w-14 mx-auto rounded bg-zinc-200" /></td>
                              <td className="py-3 px-3 text-right"><div className="h-4 w-20 ml-auto rounded bg-zinc-200" /></td>
                              <td className="py-3 px-3 text-center"><div className="h-5 w-16 mx-auto rounded-full bg-zinc-200" /></td>
                            </tr>
                          ))
                        ) : transactions.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="py-12 text-center text-zinc-500">
                              <div className="flex flex-col items-center justify-center gap-2">
                                <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400 mb-1">
                                  <IconReceipt className="w-5 h-5" />
                                </div>
                                <p className="font-bold text-zinc-800 text-xs">
                                  Belum Ada Transaksi
                                </p>
                                <button
                                  type="button"
                                  onClick={() => handleApplyTxPreset("30_DAYS")}
                                  className="mt-1 px-3.5 py-1.5 bg-zinc-100 hover:bg-zinc-200 rounded-xl text-xs font-semibold text-zinc-700 transition"
                                >
                                  Tampilkan 30 Hari Terakhir
                                </button>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          transactions.map((t, idx) => {
                            const isPaid = t.booking_status === "PAID";
                            const isPending = t.booking_status === "PENDING";

                            return (
                              <tr key={t.id || t.booking_code} className="hover:bg-zinc-50/80 transition group">
                                {/* No */}
                                <td className="py-3 px-3 text-center text-zinc-400 tabular-nums text-[11px] tabular-nums">
                                  {(txPagination.page - 1) * PAGE_SIZE + idx + 1}
                                </td>

                                {/* Booking Code */}
                                <td className="py-3 px-3 tabular-nums font-bold text-zinc-900 whitespace-nowrap">
                                  <span className="px-2 py-0.5 rounded-lg bg-zinc-100 text-zinc-800 border border-zinc-200/90 text-xs">
                                    {t.booking_code}
                                  </span>
                                </td>

                                {/* Created At */}
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span className="font-medium text-zinc-900 block">
                                    {t.transaction_date}
                                  </span>
                                  <span className="text-[10px] text-zinc-400 tabular-nums tabular-nums">
                                    {t.transaction_time} WIB
                                  </span>
                                </td>

                                {/* Customer */}
                                <td className="py-3 px-3">
                                  <span className="font-semibold text-zinc-900 block truncate max-w-[150px]">
                                    {t.customer_name}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 tabular-nums tabular-nums block">
                                    {t.customer_phone}
                                  </span>
                                </td>

                                {/* Cinema & Studio */}
                                <td className="py-3 px-3">
                                  <span className="font-semibold text-zinc-800 block truncate max-w-[170px]" title={t.cinema_name}>
                                    {t.cinema_name}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 block">
                                    {t.studio_name} ({t.studio_type})
                                  </span>
                                </td>

                                {/* Movie & Showtime */}
                                <td className="py-3 px-3">
                                  <span className="font-bold text-zinc-900 block truncate max-w-[180px]" title={t.movie_title}>
                                    {t.movie_title}
                                  </span>
                                  <span className="text-[10px] text-amber-700 tabular-nums block font-semibold tabular-nums">
                                    {t.show_date} • {t.start_time} WIB
                                  </span>
                                </td>

                                {/* Seats & Tickets */}
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  <span className="font-bold text-zinc-900 block text-xs tabular-nums">
                                    {t.seats_booked}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 tabular-nums tabular-nums">
                                    {t.total_tickets} tiket
                                  </span>
                                </td>

                                {/* Payment Method */}
                                <td className="py-3 px-3 text-center whitespace-nowrap tabular-nums text-[11px] text-zinc-700 font-medium">
                                  <span className="px-1.5 py-0.5 rounded-md bg-zinc-100 border border-zinc-200">
                                    {t.payment_method || "QRIS"}
                                  </span>
                                </td>

                                {/* Total Amount */}
                                <td className="py-3 px-3 text-right font-sans font-extrabold text-slate-900 whitespace-nowrap tabular-nums tracking-tight">
                                  Rp {Number(t.total_amount || 0).toLocaleString("id-ID")}
                                </td>

                                {/* Status Badge */}
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums tracking-wide ${isPaid
                                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                                      : isPending
                                        ? "bg-amber-50 text-amber-800 border border-amber-200/80"
                                        : "bg-rose-50 text-rose-800 border border-rose-200/80"
                                      }`}
                                  >
                                    {isPaid ? "● LUNAS" : isPending ? "⏳ MENUNGGU" : "✕ BATAL"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>

                      {/* Table Footer Summary */}
                      {transactions.length > 0 && (
                        <tfoot className="bg-zinc-50 border-t-2 border-zinc-200 font-semibold text-zinc-900">
                          <tr>
                            <td colSpan={6} className="py-3 px-4 text-xs font-bold uppercase tracking-wider">
                              Total Ringkasan Laporan
                            </td>
                            <td className="py-3 px-3 text-center tabular-nums font-bold text-zinc-900 tabular-nums">
                              {transactionsMeta.totalTickets} Tiket
                            </td>
                            <td className="py-3 px-3 text-center text-[11px] text-zinc-500 font-normal">
                              -
                            </td>
                            <td className="py-3 px-3 text-right font-sans font-black text-sm text-[var(--brand-accent)] tabular-nums tracking-tight">
                              Rp {Number(transactionsMeta.totalRevenue).toLocaleString("id-ID")}
                            </td>
                            <td className="py-3 px-3 text-center tabular-nums text-[10px] text-slate-500 font-normal">
                              {transactionsMeta.paidCount} Lunas
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                  <PaginationBar
                    page={txPagination.page}
                    pageSize={PAGE_SIZE}
                    totalCount={txPagination.totalCount}
                    onPageChange={(p) => setTxPage(p)}
                    label="transaksi"
                    loading={transactionsLoading}
                  />
                </div>
              </div>
            )}

            {/* TAB: KATALOG FILM */}
            {activeTab === "movies" && dashboardData && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div className="flex gap-1 bg-zinc-100 border border-zinc-200/80 rounded-xl p-1 w-fit">
                    <button
                      onClick={() => setMovieFilter("ALL")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${movieFilter === "ALL" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                        }`}
                    >
                      Semua ({dashboardData.movies.length})
                    </button>
                    <button
                      onClick={() => setMovieFilter("NOW_SHOWING")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${movieFilter === "NOW_SHOWING" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                        }`}
                    >
                      Tayang ({metrics.nowShowingCount})
                    </button>
                    <button
                      onClick={() => setMovieFilter("ADVANCE")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${movieFilter === "ADVANCE" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                        }`}
                    >
                      Advance ({metrics.advanceCount})
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <input
                        type="text"
                        value={movieSearch}
                        onChange={(e) => setMovieSearch(e.target.value)}
                        placeholder="Cari judul film..."
                        className="px-3 py-2 pl-8 border border-zinc-200 rounded-xl text-xs w-full sm:w-60 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 bg-white"
                      />
                      <IconSearch className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
                    </div>

                    <button
                      onClick={handleExportMovies}
                      className="px-3 py-2 bg-white hover:bg-zinc-50 border border-zinc-200/90 text-zinc-700 rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-2xs hover:border-zinc-300 transition shrink-0"
                      title="Ekspor Katalog Film ke Excel (.xlsx)"
                    >
                      <IconDownload className="w-3.5 h-3.5 text-amber-600" />
                      <span className="hidden sm:inline">Ekspor Film (.xlsx)</span>
                      <span className="sm:hidden">.xlsx</span>
                    </button>

                    {isAdmin && (
                      <button
                        onClick={openAddMovieModal}
                        className="px-3.5 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95 shrink-0"
                      >
                        <IconPlus className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Tambah Film</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="border border-zinc-200/90 rounded-2xl overflow-hidden bg-white shadow-xs overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-[#121215] border-b border-zinc-800 text-zinc-200 text-[11px] uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Judul Film</th>
                        <th className="py-3 px-4 font-semibold">Rating</th>
                        <th className="py-3 px-4 font-semibold">Durasi</th>
                        <th className="py-3 px-4 font-semibold">Genre</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Jadwal</th>
                        {isAdmin && <th className="py-3 px-4 font-semibold text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {paginatedMovies.map((m) => (
                        <tr key={m.id} className="hover:bg-zinc-50/70 transition">
                          <td className="py-3 px-4 font-semibold text-zinc-900">
                            <div className="flex items-center gap-3">
                              <img
                                src={m.poster_src || "/poster-hunger-games.jpg"}
                                alt={m.title}
                                className="w-8 h-11 rounded-md object-cover border border-slate-200 shrink-0 bg-slate-100"
                              />
                              <span className="truncate">{m.title}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 tabular-nums text-[11px] text-zinc-700">
                            <span className="px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200">
                              {m.age_rating}
                            </span>
                          </td>
                          <td className="py-3 px-4 tabular-nums text-[11px] text-zinc-700 tabular-nums">
                            {m.duration_minutes}m
                          </td>
                          <td className="py-3 px-4 text-zinc-600">{m.genre}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] tabular-nums font-bold ${m.status === "NOW_SHOWING"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                              : "bg-amber-50 text-amber-800 border border-amber-200/80"
                              }`}>
                              {m.status === "NOW_SHOWING" ? "Sedang Tayang" : "Advance Ticket"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-[11px] tabular-nums font-semibold text-zinc-900">
                            {m.schedule_count} sesi
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditMovieModal(m)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary-soft-hover)] text-[var(--brand-primary-dark)] font-semibold text-[11px] inline-flex items-center gap-1 transition"
                                  title="Edit Film"
                                >
                                  <IconEdit className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMovie(m)}
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                                  title="Hapus Film"
                                >
                                  <IconTrash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <PaginationBar
                    page={moviePage}
                    pageSize={PAGE_SIZE}
                    totalCount={filteredMovies.length}
                    onPageChange={setMoviePage}
                    label="film"
                  />
                </div>
              </div>
            )}

            {/* TAB: KASIR POS (WALK-IN TICKET SALES) */}
            {activeTab === "pos" && (
              <AdminPosTab
                schedules={dashboardData?.schedules || []}
                movies={dashboardData?.movies || []}
                selectedDate={selectedDate}
                onBookingComplete={() => {
                  fetchDashboardData();
                }}
              />
            )}

            {/* TAB: SCANNER TIKET (LIVE CAMERA QR & MANUAL GATE CHECK-IN) */}
            {activeTab === "scanner" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Camera QR Scanner & Manual Code Input */}
                <div className="lg:col-span-6 rounded-2xl bg-white border border-[var(--brand-primary-border)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] flex items-center justify-center">
                        <IconBarcode className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">Scanner Tiket & QR</h3>
                        <span className="text-[11px] text-slate-500 block">
                          {isCinemaOfficer ? "Gate Check-in Bioskop" : isOutletStaff ? "POS Kasir & Tiket" : "Validasi Gate"}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleExportScanLogs}
                      className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-2xs transition"
                      title="Ekspor Log Validasi Tiket ke Excel (.xlsx)"
                    >
                      <IconDownload className="w-3.5 h-3.5 text-[var(--brand-primary-dark)]" />
                      <span>Ekspor Log (.xlsx)</span>
                    </button>
                  </div>

                  {/* Live Camera QR Viewport */}
                  <div className="rounded-2xl border border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)] overflow-hidden">
                    {cameraActive ? (
                      <div className="relative bg-slate-900 aspect-video w-full flex items-center justify-center overflow-hidden">
                        <video
                          ref={videoRef}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                        {/* Clean Subtle QR Target Frame */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-44 h-44 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.38)]" />
                        </div>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-900 text-xs font-bold shadow-md transition active:scale-95"
                        >
                          Matikan Kamera
                        </button>
                      </div>
                    ) : (
                      <div className="py-8 px-4 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-white border border-[var(--brand-primary-border)] flex items-center justify-center text-[var(--brand-primary-dark)] shadow-2xs">
                          <IconBarcode className="w-5 h-5" />
                        </div>
                        <button
                          type="button"
                          onClick={startCamera}
                          className="px-4 py-2 rounded-xl bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white font-bold text-xs shadow-xs transition active:scale-95"
                        >
                          Aktifkan Kamera QR
                        </button>
                        {cameraError && (
                          <p className="text-[11px] text-rose-600 font-medium max-w-xs">{cameraError}</p>
                        )}
                      </div>
                    )}
                    <canvas ref={canvasRef} className="hidden" />
                  </div>

                  {/* Manual Booking Code Input */}
                  <form onSubmit={handleVerifyTicket} className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        ref={scannerInputRef}
                        type="text"
                        value={ticketInput}
                        onChange={(e) => setTicketInput(e.target.value)}
                        placeholder="Atau ketik kode booking CP-XXXXXX..."
                        className="w-full px-3.5 py-2.5 pl-9 border border-slate-200 rounded-xl text-xs tabular-nums uppercase focus:outline-none focus:border-[var(--brand-primary-dark)] focus:ring-2 focus:ring-[var(--brand-primary-dark)]/15 bg-white text-slate-900"
                      />
                      <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    </div>
                    <button
                      type="submit"
                      disabled={scannerLoading || !ticketInput.trim()}
                      className="px-5 py-2.5 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-bold text-xs disabled:opacity-40 transition active:scale-95 shadow-xs"
                    >
                      {scannerLoading ? "Memeriksa..." : "Verifikasi"}
                    </button>
                  </form>

                  {scannerMessage && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${scannerMessage.type === "success"
                        ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                        : "bg-rose-50 text-rose-900 border border-rose-200"
                        }`}
                    >
                      {scannerMessage.type === "success" ? (
                        <IconCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <IconAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>{scannerMessage.text}</span>
                    </div>
                  )}
                </div>

                {/* Right Column: Ticket Verification Detail & Check-In */}
                <div className="lg:col-span-6">
                  {verifiedTicket?.booking ? (() => {
                    const ticketUnits = verifiedTicket.desks || verifiedTicket.seats || [];
                    const allCheckedIn =
                      ticketUnits.length > 0 &&
                      ticketUnits.every((s) => (s.desk_status || s.seat_status) === "CHECKED_IN");
                    return (
                    <div className="rounded-2xl bg-white border border-stone-200 shadow-2xs p-5 space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                        <div>
                          <span className="text-[10px] tabular-nums text-stone-400 uppercase tracking-wider block">
                            KODE BOOKING
                          </span>
                          <span className="text-xl font-black tabular-nums text-[#141414]">
                            {verifiedTicket.booking.booking_code}
                          </span>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-bold tabular-nums ${allCheckedIn
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                            }`}
                        >
                          {allCheckedIn ? "SUDAH CHECK-IN" : "SIAP MASUK"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="text-[10px] tabular-nums text-stone-400 block uppercase">Layanan</span>
                          <span className="font-bold text-[#141414] text-sm block">
                            {verifiedTicket.booking.space_title || verifiedTicket.booking.movie_title || "Coworking Hourly"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] tabular-nums text-stone-400 block uppercase">Lantai</span>
                          <span className="font-bold text-[#D94E32] text-sm block">
                            {verifiedTicket.booking.room_name || verifiedTicket.booking.studio_name || "Lantai 1"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] tabular-nums text-stone-400 block uppercase">Jam Sewa</span>
                          <span className="font-bold tabular-nums text-[#141414]">
                            {verifiedTicket.booking.start_time?.slice(0, 5)}
                            {verifiedTicket.booking.end_time ? ` – ${verifiedTicket.booking.end_time.slice(0, 5)}` : ""} WIB
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] tabular-nums text-stone-400 block uppercase">Pemesan</span>
                          <span className="font-bold text-[#141414] truncate block">
                            {verifiedTicket.booking.customer_name}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-stone-100">
                        <span className="text-[10px] tabular-nums text-stone-400 block uppercase mb-2">Kursi / Meja</span>
                        <div className="flex flex-wrap gap-2">
                          {ticketUnits.map((unit, idx) => {
                            const checked = (unit.desk_status || unit.seat_status) === "CHECKED_IN";
                            return (
                            <div
                              key={unit.booking_desk_id || unit.booking_seat_id || idx}
                              className={`px-3 py-1.5 rounded-xl border tabular-nums font-bold text-xs flex items-center gap-1.5 ${checked
                                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                                : "bg-[#FDF8F3] border-stone-200 text-[#141414]"
                                }`}
                            >
                              {checked && <IconCheck className="w-3.5 h-3.5 text-emerald-600" />}
                              <span>{unit.desk_number || `${unit.row_label || ""}${unit.seat_number || ""}`}</span>
                            </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          onClick={handleCheckInTicket}
                          disabled={scannerLoading || allCheckedIn}
                          className="flex-1 py-3 bg-[#D94E32] hover:bg-[#c44228] text-white rounded-xl font-bold text-xs disabled:opacity-40 transition active:scale-[0.98] shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <IconCheck className="w-4 h-4" />
                          <span>
                            {allCheckedIn ? "Sudah Check-In" : "Check-in & Konfirmasi (Enter)"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => printPhysicalTicket(verifiedTicket)}
                          className="px-4 py-3 bg-white hover:bg-stone-50 border border-stone-300 text-[#141414] rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>🖨 Cetak Bukti</span>
                        </button>
                      </div>
                    </div>
                    );
                  })() : (
                    <div className="rounded-2xl bg-white border border-dashed border-[var(--brand-primary-border)] p-10 text-center flex flex-col items-center justify-center space-y-2">
                      <div className="w-10 h-10 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] flex items-center justify-center">
                        <IconBarcode className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-slate-800">Belum Ada Tiket Dipindai</span>
                      <span className="text-[11px] text-slate-400">
                        Arahkan kamera ke QR Code atau masukkan kode booking
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: PROFIL LOKASI COWORKING */}
            {activeTab === "cinemas" && isAdmin && dashboardData && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-stone-200">
                  <div>
                    <h2 className="font-['Playfair_Display',Georgia,serif] text-xl font-bold text-[#141414]">
                      Profil Lokasi Studyholic
                    </h2>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-stone-500 tabular-nums">
                      <span className="font-semibold text-[#141414]">
                        {dashboardData.cinemas?.length || 1} Lokasi
                      </span>
                      <span className="text-stone-300">•</span>
                      <span>{dashboardData.studios?.length || 0} Lantai</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportCinemas}
                      className="px-3.5 py-2 bg-white hover:bg-stone-50 border border-stone-200 text-[#141414] rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      title="Ekspor Profil Lokasi & Lantai ke Excel (.xlsx)"
                    >
                      <IconDownload className="w-3.5 h-3.5 text-[#D94E32]" />
                      <span className="hidden sm:inline">Ekspor Lokasi &amp; Lantai (.xlsx)</span>
                      <span className="sm:hidden">.xlsx</span>
                    </button>

                    <button
                      onClick={() => {
                        setCinemaForm({
                          id: null,
                          name: "",
                          city: "JAKARTA",
                          address: "",
                          openHours: "08:00 - 22:00 WIB",
                          facilities: "High Speed WiFi 1Gbps, Free Flow, Power Outlet, Musholla, Free Printing",
                        });
                        setCinemaModalOpen(true);
                      }}
                      className="px-4 py-2 bg-[#141414] hover:bg-stone-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      <IconPlus className="w-3.5 h-3.5" />
                      <span>Tambah Lokasi</span>
                    </button>

                    <button
                      onClick={() => setActiveTab("floor-layout")}
                      className="px-4 py-2 bg-[#D94E32] hover:bg-[#c44228] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      <span>Atur Denah Lantai</span>
                      <IconChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Single Venue Card */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dashboardData.cinemas?.map((cinema) => {
                    const venueFloors = dashboardData.studios?.filter(
                      (st) => Number(st.cinema_id) === Number(cinema.id)
                    ) || [];
                    const totalCapacity = venueFloors.reduce(
                      (acc, st) => acc + (Number(st.total_capacity) || 0),
                      0
                    );

                    return (
                      <div
                        key={cinema.id}
                        className="border border-stone-200 rounded-2xl p-6 bg-white hover:border-[#D94E32]/50 transition shadow-2xs space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="inline-block text-[10px] tabular-nums font-bold px-2.5 py-0.5 rounded-full bg-[#D94E32]/10 text-[#D94E32] mb-1.5 uppercase tracking-wider">
                              {cinema.city || "JAKARTA"}
                            </span>
                            <h3 className="font-bold text-[#141414] text-base leading-snug">
                              {cinema.name}
                            </h3>
                          </div>
                          <span className="text-[10px] tabular-nums px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full font-bold">
                            Operasional
                          </span>
                        </div>

                        <p className="text-xs text-stone-600 leading-relaxed">
                          {cinema.address || "Studyholic Coworking Hub"}
                        </p>

                        <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-600">
                          <div>
                            <span className="font-bold text-[#141414] tabular-nums">{venueFloors.length}</span> Lantai
                            <span className="text-stone-300 mx-1.5">•</span>
                            <span className="font-bold text-[#141414] tabular-nums">{totalCapacity}</span> Kursi / Unit
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setCinemaForm({
                                  id: cinema.id,
                                  name: cinema.name || "",
                                  city: cinema.city || "JAKARTA",
                                  address: cinema.address || "",
                                  openHours: cinema.open_hours || "08:00 - 22:00 WIB",
                                  facilities: cinema.facilities || "",
                                });
                                setCinemaModalOpen(true);
                              }}
                              className="text-xs font-bold text-stone-700 hover:text-[#141414] underline cursor-pointer"
                            >
                              Edit Lokasi
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveTab("floor-layout")}
                              className="text-xs font-bold text-[#D94E32] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <span>Kelola Denah</span>
                              <IconChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB: STUDIO & KURSI (PILIH CABANG -> TAMBAH STUDIO -> DETAIL DENAH KURSI) */}
            {activeTab === "studios" && dashboardData && (
              <div className="space-y-4">
                {activeDetailStudio ? (
                  /* STEP 3: DETAIL STUDIO & INTERACTIVE SEAT MAP BUILDER */
                  <div className="space-y-4">
                    {/* Top Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[var(--brand-primary-border)] shadow-xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveDetailStudio(null)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1 transition"
                        >
                          <IconChevronLeft className="w-3.5 h-3.5" />
                          <span>Kembali</span>
                        </button>
                        <div>
                          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <span>{activeDetailStudio.name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] tabular-nums text-[10px] font-bold">
                              {activeDetailStudio.studio_type}
                            </span>
                          </h2>
                          <span className="text-[11px] tabular-nums text-slate-500">
                            {activeDetailStudio.cinema_name} • {seatMapSeats.length} Kursi Terpasang
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleSaveSeatMap}
                        disabled={isSavingSeats || seatMapLoading}
                        className="px-4 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-bold text-xs shadow-xs transition active:scale-95 disabled:opacity-50"
                      >
                        {isSavingSeats ? "Menyimpan..." : "Simpan Denah Kursi"}
                      </button>
                    </div>

                    {/* Seat Map Controls & Brush Palette */}
                    <div className="p-4 rounded-2xl bg-white border border-[var(--brand-primary-border)] shadow-xs flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-700">Ukuran Grid:</span>
                        <input
                          type="number"
                          min={1}
                          max={14}
                          value={seatGridRows}
                          onChange={(e) => setSeatGridRows(e.target.value)}
                          className="w-14 px-2 py-1 border border-slate-200 rounded-lg tabular-nums text-center text-xs"
                          title="Jumlah Baris (Maks 14)"
                        />
                        <span className="text-slate-400">×</span>
                        <input
                          type="number"
                          min={1}
                          max={18}
                          value={seatGridCols}
                          onChange={(e) => setSeatGridCols(e.target.value)}
                          className="w-14 px-2 py-1 border border-slate-200 rounded-lg tabular-nums text-center text-xs"
                          title="Jumlah Kolom (Maks 18)"
                        />
                        <button
                          type="button"
                          onClick={handleGenerateSeatGrid}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[11px] transition"
                        >
                          Buat Grid
                        </button>
                      </div>

                      {/* Brush Selector */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 mr-1">Kuas Kursi:</span>
                        {[
                          { id: "STANDARD", label: "Standard", cls: "bg-slate-100 text-slate-800 border-slate-300" },
                          { id: "VIP", label: "VIP Recliner", cls: "bg-amber-50 text-amber-800 border-amber-300" },
                          { id: "SWEETBOX", label: "Sweetbox (2 Kursi)", cls: "bg-purple-50 text-purple-800 border-purple-300" },
                          { id: "AISLE", label: "Lorong / Hapus", cls: "bg-rose-50 text-rose-700 border-rose-300" },
                        ].map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSeatBrush(b.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${b.cls} ${seatBrush === b.id ? "ring-2 ring-[var(--brand-primary-dark)] ring-offset-1" : "opacity-75 hover:opacity-100"
                              }`}
                          >
                            {b.id === "AISLE" ? (
                              <span className="w-3.5 h-3.5 rounded border border-dashed border-rose-400 inline-block" />
                            ) : (
                              <CinemaSeatVisual variant={b.id} size="xs" />
                            )}
                            <span>{b.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Interactive Visual Seat Map Canvas */}
                    <div className="p-6 rounded-2xl bg-white border border-[var(--brand-primary-border)] shadow-xs overflow-x-auto">
                      {seatMapLoading ? (
                        <div className="py-12 text-center text-xs text-slate-400">Memuat denah kursi dari database...</div>
                      ) : (
                        <div className="min-w-[520px] flex flex-col items-center space-y-6">
                          {/* Cinema Screen */}
                          <div className="w-3/4 max-w-md text-center space-y-1">
                            <div className="h-2 rounded-full bg-gradient-to-r from-slate-200 via-[var(--brand-primary-dark)] to-slate-200 shadow-xs" />
                            <span className="text-[10px] tabular-nums tracking-[0.25em] text-slate-400 uppercase block">
                              LAYAR BIOSKOP
                            </span>
                          </div>

                          {/* Seat Grid Rows */}
                          <div className="space-y-1.5">
                            {Array.from({ length: Math.max(1, Math.min(14, Number(seatGridRows) || 8)) }).map((_, rIdx) => {
                              const rowLabel = "ABCDEFGHIJKLMN"[rIdx];
                              const colsCount = Math.max(1, Math.min(18, Number(seatGridCols) || 8));
                              return (
                                <div key={rowLabel} className="flex items-center gap-2">
                                  <span className="w-5 text-center tabular-nums font-bold text-[11px] text-slate-400">
                                    {rowLabel}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {(() => {
                                      const cells = [];
                                      for (let colNum = 1; colNum <= colsCount; colNum++) {
                                        const seat = seatMapSeats.find(
                                          (s) => s.row_label === rowLabel && Number(s.seat_number) === colNum
                                        );
                                        const nextSeat =
                                          colNum < colsCount
                                            ? seatMapSeats.find(
                                              (s) => s.row_label === rowLabel && Number(s.seat_number) === colNum + 1
                                            )
                                            : null;
                                        const isSweetboxPair =
                                          seat?.seat_tier === "SWEETBOX" && nextSeat?.seat_tier === "SWEETBOX";

                                        if (isSweetboxPair) {
                                          const pairEnd = colNum + 1;
                                          cells.push(
                                            <button
                                              key={`${colNum}-${pairEnd}`}
                                              type="button"
                                              onClick={() => handleSeatCellClick(rowLabel, colNum, pairEnd)}
                                              className="group relative flex items-center justify-center transition active:scale-95 focus:outline-none"
                                              title={`${rowLabel}${colNum}-${rowLabel}${pairEnd} • SWEETBOX (2x / 2 Slot)`}
                                            >
                                              <CinemaSeatVisual
                                                variant="SWEETBOX"
                                                label={`${rowLabel}${colNum}-${pairEnd}`}
                                                size="md"
                                                span={2}
                                              />
                                            </button>
                                          );
                                          colNum++;
                                        } else {
                                          cells.push(
                                            <button
                                              key={colNum}
                                              type="button"
                                              onClick={() => handleSeatCellClick(rowLabel, colNum)}
                                              className="group relative flex items-center justify-center transition active:scale-90 focus:outline-none"
                                              title={seat ? `${rowLabel}${colNum} • ${seat.seat_tier} (${seat.price_multiplier}x)` : `Kosong / Lorong (${rowLabel}${colNum})`}
                                            >
                                              {seat ? (
                                                <CinemaSeatVisual
                                                  variant={seat.seat_tier || "STANDARD"}
                                                  label={`${rowLabel}${colNum}`}
                                                  size="md"
                                                />
                                              ) : (
                                                <span className="w-9 h-9 rounded-lg border border-dashed border-slate-200/90 bg-slate-50/40 hover:border-slate-400 hover:bg-slate-100/70 flex items-center justify-center text-[10px] tabular-nums text-slate-300 hover:text-slate-500 transition">
                                                  +
                                                </span>
                                              )}
                                            </button>
                                          );
                                        }
                                      }
                                      return cells;
                                    })()}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Legend Kategori Kursi */}
                          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-5 text-[11px] text-slate-600">
                            <span className="inline-flex items-center gap-1.5">
                              <CinemaSeatVisual variant="STANDARD" size="xs" />
                              <span>Standard</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <CinemaSeatVisual variant="VIP" size="xs" />
                              <span>VIP Recliner</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <CinemaSeatVisual variant="SWEETBOX" size="xs" />
                              <span>Sweetbox Sofa (2 Kursi)</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="w-4 h-4 rounded border border-dashed border-slate-300 bg-slate-50 inline-block" />
                              <span>Lorong / Kosong</span>
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : isAdmin && effectiveStudioBranchId === "NONE" ? (
                  /* STEP 1: ADMIN MUST CHOOSE BRANCH FIRST */
                  <div className="space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Studio & Denah Kursi</h2>
                        <span className="text-xs text-slate-500">Pilih cabang bioskop terlebih dahulu untuk mengelola studio</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {dashboardData.cinemas?.map((cinema) => {
                        const cStudios = dashboardData.studios?.filter((st) => Number(st.cinema_id) === Number(cinema.id)) || [];
                        const cSeats = cStudios.reduce((acc, st) => acc + Number(st.total_capacity || 0), 0);
                        return (
                          <button
                            key={cinema.id}
                            type="button"
                            onClick={() => setStudioBranchId(String(cinema.id))}
                            className="text-left p-5 rounded-2xl bg-white border border-[var(--brand-primary-border)] hover:border-[var(--brand-primary-dark)] shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] hover:shadow-md transition-all group space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="inline-block text-[10px] tabular-nums font-bold px-2 py-0.5 rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary-dark)] mb-1.5">
                                  {cinema.city || "JABODETABEK"}
                                </span>
                                <h3 className="font-bold text-slate-900 text-sm group-hover:text-[var(--brand-primary-dark)] transition">
                                  {cinema.name}
                                </h3>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-sans font-bold text-[11px] tabular-nums">
                                {cStudios.length} Studio
                              </span>
                            </div>
                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                              <span className="text-slate-500 tabular-nums text-[11px]">{cSeats} Total Kursi</span>
                              <span className="font-bold text-[var(--brand-primary-dark)] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                <span>Kelola Studio</span>
                                <IconChevronRight className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* STEP 2: LIST STUDIOS IN SELECTED BRANCH + ADD STUDIO BUTTON */
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setStudioBranchId("NONE")}
                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1 shadow-2xs transition"
                          >
                            <IconChevronLeft className="w-3.5 h-3.5" />
                            <span>Cabang</span>
                          </button>
                        )}
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">
                            {dashboardData.cinemas?.find((c) => String(c.id) === String(effectiveStudioBranchId))?.name || "Studio Cabang"}
                          </h2>
                          <span className="text-[11px] tabular-nums text-slate-500">
                            {branchStudiosList.length} Studio • {branchStudiosList.reduce((acc, st) => acc + Number(st.total_capacity || 0), 0)} Kursi Fisik
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setStudioModalOpen(true)}
                        className="px-3.5 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95"
                      >
                        <IconPlus className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Tambah Studio</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {branchStudiosList.map((st) => (
                        <div
                          key={st.id}
                          className="p-5 border border-[var(--brand-primary-border)] hover:border-[var(--brand-primary-dark)] rounded-2xl bg-white shadow-[0_2px_12px_-4px_var(--brand-primary-shadow)] space-y-3 transition"
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-bold text-slate-900 text-sm">{st.name}</p>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] tabular-nums font-semibold">
                              {st.studio_type}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                            <p className="text-lg font-black font-sans text-slate-900 tabular-nums">
                              {st.total_capacity} <span className="text-xs font-normal text-slate-500">kursi</span>
                            </p>
                            <button
                              type="button"
                              onClick={() => openStudioSeatDetail(st)}
                              className="px-3 py-1.5 rounded-xl bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary-soft-hover)] text-[var(--brand-primary-dark)] font-bold text-[11px] flex items-center gap-1 transition"
                            >
                              <span>Denah Kursi</span>
                              <IconChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: PENGGUNA & STAF */}
            {activeTab === "users" && dashboardData && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  {isAdmin ? (
                    <div className="flex flex-wrap gap-1 bg-zinc-100 border border-zinc-200/80 rounded-xl p-1 w-fit">
                      <button
                        onClick={() => setUserRoleFilter("ALL")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${userRoleFilter === "ALL" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Semua ({usersRoleCounts.ALL || metrics.totalUsers || usersPagination.totalCount})
                      </button>
                      <button
                        onClick={() => setUserRoleFilter("ADMIN")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${userRoleFilter === "ADMIN" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Admin Pusat
                      </button>
                      <button
                        onClick={() => setUserRoleFilter("OFFICER")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${userRoleFilter === "OFFICER" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Admin Cabang
                      </button>
                      <button
                        onClick={() => setUserRoleFilter("KASIR")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${userRoleFilter === "KASIR" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Kasir
                      </button>
                      <button
                        onClick={() => setUserRoleFilter("USER")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${userRoleFilter === "USER" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900"
                          }`}
                      >
                        Member
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">Akun Kasir Cabang</h2>
                      <span className="text-[11px] text-slate-500">
                        Kelola akun kasir / petugas gate untuk cabang bioskop Anda.
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    {(isAdmin || isCinemaOfficer) && (
                      <button
                        onClick={handleExportUsers}
                        className="px-3.5 py-1.5 bg-white hover:bg-zinc-50 border border-zinc-200/90 text-zinc-700 rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-2xs hover:border-zinc-300 transition shrink-0"
                        title="Ekspor Data Pengguna ke Excel (.xlsx)"
                      >
                        <IconDownload className="w-3.5 h-3.5 text-amber-600" />
                        <span className="hidden sm:inline">
                          {isCinemaOfficer ? "Ekspor Kasir (.xlsx)" : "Ekspor Pengguna (.xlsx)"}
                        </span>
                        <span className="sm:hidden">.xlsx</span>
                      </button>
                    )}

                    {(isAdmin || isCinemaOfficer) && (
                      <button
                        onClick={openAddUserModal}
                        className="px-3.5 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95 shrink-0"
                      >
                        <IconPlus className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{isCinemaOfficer ? "Tambah Kasir" : "Tambah Admin Cabang"}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="border border-zinc-200/90 rounded-2xl overflow-hidden bg-white shadow-xs overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-[#121215] border-b border-zinc-800 text-zinc-200 text-[11px] uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Nama</th>
                        <th className="py-3 px-4 font-semibold">Email</th>
                        <th className="py-3 px-4 font-semibold">Telepon</th>
                        <th className="py-3 px-4 font-semibold">Role</th>
                        <th className="py-3 px-4 font-semibold">Cabang</th>
                        <th className="py-3 px-4 font-semibold text-right">Terdaftar</th>
                        {(isAdmin || isCinemaOfficer) && <th className="py-3 px-4 font-semibold text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {usersLoading ? (
                        Array.from({ length: 6 }).map((_, skIdx) => (
                          <tr key={`usr-sk-${skIdx}`} className="animate-pulse">
                            <td className="py-3 px-4"><div className="h-3.5 w-36 rounded bg-zinc-200" /></td>
                            <td className="py-3 px-4"><div className="h-3 w-44 rounded bg-zinc-200" /></td>
                            <td className="py-3 px-4"><div className="h-3 w-28 rounded bg-zinc-200" /></td>
                            <td className="py-3 px-4"><div className="h-5 w-20 rounded-full bg-zinc-200" /></td>
                            <td className="py-3 px-4"><div className="h-3 w-36 rounded bg-zinc-200" /></td>
                            <td className="py-3 px-4 text-right"><div className="h-3 w-20 ml-auto rounded bg-zinc-200" /></td>
                            {(isAdmin || isCinemaOfficer) && (
                              <td className="py-3 px-4 text-right"><div className="h-6 w-14 ml-auto rounded-lg bg-zinc-200" /></td>
                            )}
                          </tr>
                        ))
                      ) : usersList.length > 0 ? (
                        usersList.map((u) => {
                          const canEdit =
                            isAdmin ||
                            (isCinemaOfficer &&
                              u.role === "KASIR" &&
                              (!currentUser?.cinemaId || Number(u.cinema_id) === Number(currentUser.cinemaId)));
                          const canDelete =
                            Number(u.id) !== Number(currentUser?.id) &&
                            ((isAdmin && u.role !== "USER") ||
                              (isCinemaOfficer &&
                                u.role === "KASIR" &&
                                (!currentUser?.cinemaId || Number(u.cinema_id) === Number(currentUser.cinemaId))));
                          return (
                            <tr key={u.id} className="hover:bg-zinc-50/70 transition">
                              <td className="py-3 px-4 font-semibold text-zinc-900">{u.name}</td>
                              <td className="py-3 px-4 tabular-nums text-[11px] text-zinc-600">{u.email}</td>
                              <td className="py-3 px-4 tabular-nums text-[11px] text-zinc-800">
                                {u.phone_number}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${u.role === "ADMIN"
                                    ? "border-purple-200 bg-purple-50 text-purple-800"
                                    : u.role === "OFFICER"
                                      ? "border-amber-200 bg-amber-50 text-amber-800"
                                      : u.role === "KASIR"
                                        ? "border-blue-200 bg-blue-50 text-blue-800"
                                        : "border-zinc-200 bg-zinc-50 text-zinc-700"
                                    }`}
                                >
                                  {u.role === "ADMIN"
                                    ? "Admin Pusat"
                                    : u.role === "OFFICER"
                                      ? "Admin Cabang"
                                      : u.role === "KASIR"
                                        ? "Kasir"
                                        : "Member"}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-[11px] text-zinc-600">
                                {u.role === "ADMIN"
                                  ? "Pusat (Semua Cabang)"
                                  : u.cinema_name || (u.role === "USER" ? "-" : "Belum ditugaskan")}
                              </td>
                              <td className="py-3 px-4 text-right tabular-nums text-[11px] text-zinc-500">
                                {new Date(u.created_at).toLocaleDateString("id-ID")}
                              </td>
                              {(isAdmin || isCinemaOfficer) && (
                                <td className="py-3 px-4 text-right">
                                  {canEdit || canDelete ? (
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={() => openEditUserModal(u)}
                                          className="px-2.5 py-1.5 rounded-lg bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary-soft-hover)] text-[var(--brand-primary-dark)] font-semibold text-[11px] inline-flex items-center gap-1 transition"
                                          title="Edit Akun & Reset Password"
                                        >
                                          <IconEdit className="w-3.5 h-3.5" />
                                          <span>Edit</span>
                                        </button>
                                      )}
                                      {canDelete && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteUser(u)}
                                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                                          title="Hapus Akun"
                                        >
                                          <IconTrash className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-zinc-300">-</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-zinc-400">
                            {isCinemaOfficer
                              ? "Belum ada akun kasir untuk cabang ini. Klik Tambah Kasir untuk membuat akun."
                              : "Tidak ada data pengguna."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  <PaginationBar
                    page={usersPagination.page}
                    pageSize={PAGE_SIZE}
                    totalCount={usersPagination.totalCount}
                    onPageChange={(p) => setUsersPage(p)}
                    label="pengguna"
                    loading={usersLoading}
                  />
                </div>
              </div>
            )}

            {/* TAB: PROMO */}
            {activeTab === "promos" && <AdminPromosTab showToast={showToast} movies={dashboardData?.movies || []} />}

            {quickScheduleMovie && (
              <QuickScheduleModal
                movie={quickScheduleMovie}
                studios={displayedStudios}
                selectedDate={selectedDate}
                repeatDays={dragRepeatDays}
                onClose={() => setQuickScheduleMovie(null)}
                onSaved={() => fetchDashboardData?.()}
                showToast={showToast}
              />
            )}

            {/* TAB: PEMBAYARAN */}
            {activeTab === "payments" && <AdminPaymentsTab showToast={showToast} />}

            {/* TAB: MONITORING WAKTU MEJA (KASIR & ADMIN) */}
            {activeTab === "monitoring" && <AdminMonitoringTab />}

            {/* TAB: DENAH LANTAI MANUAL */}
            {activeTab === "floor-layout" && <AdminFloorLayoutTab />}

            {/* TAB: HARGA & LAYANAN */}
            {activeTab === "pricing" && (
              <AdminPricingTab
                isAdmin={isAdmin}
                userRole={currentUser?.role}
                cinemaId={currentUser?.cinemaId}
                showToast={showToast}
              />
            )}

            {/* TAB: BRANDING WEB */}
            {activeTab === "brand" && isAdmin && <AdminBrandTab showToast={showToast} />}

            {/* TAB: AUDIT LOG */}
            {activeTab === "audit" && dashboardData && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex flex-wrap gap-1 bg-zinc-100 border border-zinc-200/80 rounded-xl p-1 w-fit">
                    {[
                      { id: "ALL", label: `Semua (${auditPagination.totalCount})` },
                      { id: "INSERT", label: "INSERT" },
                      { id: "UPDATE", label: "UPDATE" },
                      { id: "DELETE", label: "DELETE" },
                      { id: "OTHER", label: "Lainnya" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAuditActionFilter(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          auditActionFilter === opt.id
                            ? "bg-white text-zinc-900 shadow-xs"
                            : "text-zinc-600 hover:text-zinc-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:flex-initial">
                      <input
                        type="text"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Cari tabel atau operator..."
                        className="px-3 py-2 pl-8 border border-zinc-200 rounded-xl text-xs w-full sm:w-56 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 bg-white"
                      />
                      <IconSearch className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
                    </div>

                    <button
                      type="button"
                      onClick={handleExportAuditLogs}
                      disabled={auditLoading || auditPagination.totalCount === 0}
                      className="px-3.5 py-2 bg-white hover:bg-zinc-50 border border-zinc-200/90 text-zinc-700 rounded-xl font-semibold text-xs flex items-center gap-1.5 shadow-2xs hover:border-zinc-300 transition shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                      title="Ekspor Audit Log ke Excel (.xlsx)"
                    >
                      <IconDownload className="w-3.5 h-3.5 text-amber-600" />
                      <span className="hidden sm:inline">Ekspor Audit (.xlsx)</span>
                      <span className="sm:hidden">.xlsx</span>
                    </button>
                  </div>
                </div>

                <div className="border border-zinc-200/90 rounded-2xl overflow-hidden bg-white shadow-xs overflow-x-auto">
                  <table className="w-full text-left">
                  <thead className="bg-[#121215] border-b border-zinc-800 text-zinc-200 text-[11px] uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Tabel</th>
                      <th className="py-3 px-4 font-semibold">Aksi</th>
                      <th className="py-3 px-4 font-semibold">Oleh</th>
                      <th className="py-3 px-4 font-semibold text-right">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-xs tabular-nums">
                    {auditLoading ? (
                      Array.from({ length: 6 }).map((_, skIdx) => (
                        <tr key={`aud-sk-${skIdx}`} className="animate-pulse">
                          <td className="py-3 px-4"><div className="h-3.5 w-24 rounded bg-zinc-200" /></td>
                          <td className="py-3 px-4"><div className="h-5 w-16 rounded-full bg-zinc-200" /></td>
                          <td className="py-3 px-4"><div className="h-3.5 w-32 rounded bg-zinc-200" /></td>
                          <td className="py-3 px-4 text-right"><div className="h-3.5 w-32 ml-auto rounded bg-zinc-200" /></td>
                        </tr>
                      ))
                    ) : auditLogs.length > 0 ? (
                      auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-zinc-50/70 transition">
                          <td className="py-3 px-4 font-semibold text-zinc-900">{log.table_name}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${log.action_type === "INSERT"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : log.action_type === "UPDATE"
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-rose-50 text-rose-800 border border-rose-200"
                                }`}
                            >
                              {log.action_type}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-zinc-700">{log.changed_by}</td>
                          <td className="py-3 px-4 text-right text-zinc-500 tabular-nums">
                            {new Date(log.created_at).toLocaleString("id-ID")}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-zinc-400">
                          Belum ada aktivitas tercatat di audit log.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                  <PaginationBar
                    page={auditPagination.page}
                    pageSize={PAGE_SIZE}
                    totalCount={auditPagination.totalCount}
                    onPageChange={(p) => setAuditPage(p)}
                    label="log audit"
                    loading={auditLoading}
                  />
                </div>
              </div>
            )}

            {/* ADD / EDIT MOVIE MODAL (ADMIN ONLY) */}
            {movieModalOpen && isAdmin && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                    <h3 className="font-bold text-slate-900 text-sm">
                      {editingMovieId ? "Edit Film" : "Tambah Film Baru"}
                    </h3>
                    <button
                      onClick={() => setMovieModalOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveMovie} className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Judul Film</label>
                      <input
                        type="text"
                        placeholder="Contoh: Agak Laen 2"
                        value={movieForm.title}
                        onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[var(--brand-primary-dark)]"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Genre</label>
                        <input
                          type="text"
                          placeholder="Drama, Horor"
                          value={movieForm.genre}
                          onChange={(e) => setMovieForm({ ...movieForm, genre: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[var(--brand-primary-dark)]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Durasi (Menit)</label>
                        <input
                          type="number"
                          min={30}
                          value={movieForm.durationMinutes}
                          onChange={(e) => setMovieForm({ ...movieForm, durationMinutes: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:border-[var(--brand-primary-dark)]"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Rating</label>
                        <select
                          value={movieForm.ageRating}
                          onChange={(e) => setMovieForm({ ...movieForm, ageRating: e.target.value })}
                          className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                        >
                          <option value="SU">SU</option>
                          <option value="13+">13+</option>
                          <option value="D17+">D17+</option>
                          <option value="21+">21+</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Status</label>
                        <select
                          value={movieForm.status}
                          onChange={(e) => setMovieForm({ ...movieForm, status: e.target.value })}
                          className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                        >
                          <option value="NOW_SHOWING">Tayang</option>
                          <option value="ADVANCE">Advance</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Rilis</label>
                        <input
                          type="date"
                          value={movieForm.releaseDate}
                          onChange={(e) => setMovieForm({ ...movieForm, releaseDate: e.target.value })}
                          className="w-full px-2 py-2 border border-slate-200 rounded-xl tabular-nums text-[11px]"
                          required
                        />
                      </div>
                    </div>

                    {/* Base Price per Film */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Harga Dasar Weekday / Base Price (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={movieForm.basePrice ?? 35000}
                        onChange={(e) => setMovieForm({ ...movieForm, basePrice: Number(e.target.value || 0) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl tabular-nums text-xs font-semibold"
                        placeholder="35000"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Link Trailer YouTube (URL / Video ID)
                      </label>
                      <input
                        type="text"
                        value={movieForm.trailerUrl || ""}
                        onChange={(e) => setMovieForm({ ...movieForm, trailerUrl: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[var(--brand-primary-dark)]"
                        placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                      />
                      <p className="mt-1 text-[10px] text-slate-400">
                        Opsional — dipakai untuk tombol &ldquo;Lihat trailer&rdquo; di landing page &amp; detail film.
                      </p>
                    </div>

                    {/* Sinopsis Film (TinyMCE) */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Sinopsis Film
                      </label>
                      <RichTextEditor
                        value={movieForm.synopsis || ""}
                        onChange={(val) => setMovieForm((prev) => ({ ...prev, synopsis: val }))}
                      />
                    </div>

                    {/* Cover Poster Upload & URL */}
                    <div className="pt-1">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">Cover / Poster Film</label>
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-22 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                          {movieForm.posterDataUrl || movieForm.posterSrc ? (
                            <img
                              src={movieForm.posterDataUrl || movieForm.posterSrc}
                              alt="Preview Cover"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <IconFilm className="w-5 h-5 text-slate-300" />
                          )}
                        </div>

                        <div className="flex-1 space-y-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand-primary-soft)] hover:bg-[var(--brand-primary-soft-hover)] text-[var(--brand-primary-dark)] font-bold text-[11px] cursor-pointer transition">
                            <IconPlus className="w-3.5 h-3.5" />
                            <span>Upload Gambar (JPG/PNG)</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={handlePosterFileChange}
                              className="hidden"
                            />
                          </label>

                          <input
                            type="text"
                            placeholder="Atau URL / path: /poster-film.jpg"
                            value={movieForm.posterSrc}
                            onChange={(e) => setMovieForm({ ...movieForm, posterSrc: e.target.value, posterDataUrl: "" })}
                            className="w-full px-3 py-1.5 border border-slate-200 rounded-xl text-[11px] tabular-nums focus:outline-none focus:border-[var(--brand-primary-dark)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setMovieModalOpen(false)}
                        className="px-3.5 py-2 border border-slate-200 rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingMovie}
                        className="px-4 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-bold disabled:opacity-50"
                      >
                        {isSubmittingMovie ? "Menyimpan..." : editingMovieId ? "Simpan Perubahan" : "Simpan Film"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ADD STUDIO MODAL */}
            {studioModalOpen && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                    <h3 className="font-bold text-slate-900 text-sm">Tambah Studio Baru</h3>
                    <button
                      onClick={() => setStudioModalOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleAddStudio} className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nama Studio</label>
                      <input
                        type="text"
                        placeholder="Contoh: Studio 4 Regular"
                        value={studioForm.name}
                        onChange={(e) => setStudioForm({ ...studioForm, name: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[var(--brand-primary-dark)]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Format Auditorium</label>
                      <select
                        value={studioForm.studioType}
                        onChange={(e) => setStudioForm({ ...studioForm, studioType: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                      >
                        <option value="REGULAR">REGULAR (2D)</option>
                        <option value="MACRO_POLOS">MACRO CINEMA</option>
                        <option value="VIPOLOS">VIP LOUNGE</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Baris Kursi (A–N)</label>
                        <input
                          type="number"
                          min={1}
                          max={14}
                          value={studioForm.rowsCount}
                          onChange={(e) => setStudioForm({ ...studioForm, rowsCount: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl tabular-nums"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Kolom Kursi</label>
                        <input
                          type="number"
                          min={1}
                          max={18}
                          value={studioForm.colsCount}
                          onChange={(e) => setStudioForm({ ...studioForm, colsCount: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl tabular-nums"
                          required
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setStudioModalOpen(false)}
                        className="px-3.5 py-2 border border-slate-200 rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingStudio}
                        className="px-4 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-bold disabled:opacity-50"
                      >
                        {isSubmittingStudio ? "Membuat..." : "Simpan Studio"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ADD / EDIT LOCATION MODAL (ADMIN ONLY) */}
            {cinemaModalOpen && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
                  <div className="flex justify-between items-center pb-2 border-b border-stone-100">
                    <div>
                      <h3 className="font-bold text-[#141414] text-sm">
                        {cinemaForm.id ? "Edit Lokasi Studyholic" : "Tambah Lokasi Studyholic"}
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        {cinemaForm.id
                          ? "Perbarui nama, kota, alamat, jam operasional, dan fasilitas lokasi."
                          : "Lokasi baru akan otomatis dibuatkan Lantai 1 siap atur denah."}
                      </p>
                    </div>
                    <button
                      onClick={() => setCinemaModalOpen(false)}
                      className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
                      aria-label="Tutup modal"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleAddCinema} className="space-y-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        Nama Lokasi
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Studyholic Hub SCBD"
                        value={cinemaForm.name}
                        onChange={(e) => setCinemaForm((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#D94E32] bg-[#FDF8F3]/50"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Kota
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="JAKARTA"
                          value={cinemaForm.city}
                          onChange={(e) => setCinemaForm((prev) => ({ ...prev, city: e.target.value.toUpperCase() }))}
                          className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#D94E32] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Jam Operasional
                        </label>
                        <input
                          type="text"
                          placeholder="08:00 - 22:00 WIB"
                          value={cinemaForm.openHours || ""}
                          onChange={(e) => setCinemaForm((prev) => ({ ...prev, openHours: e.target.value }))}
                          className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#D94E32] bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        Alamat Lengkap
                      </label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Contoh: Jl. Jenderal Sudirman Kav. 52, SCBD, Jakarta Selatan"
                        value={cinemaForm.address}
                        onChange={(e) => setCinemaForm((prev) => ({ ...prev, address: e.target.value }))}
                        className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#D94E32] bg-[#FDF8F3]/50"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        Fasilitas (pisahkan dengan koma)
                      </label>
                      <input
                        type="text"
                        placeholder="High Speed WiFi 1Gbps, Free Flow, Power Outlet, Musholla"
                        value={cinemaForm.facilities || ""}
                        onChange={(e) => setCinemaForm((prev) => ({ ...prev, facilities: e.target.value }))}
                        className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#D94E32] bg-[#FDF8F3]/50"
                      />
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCinemaModalOpen(false)}
                        className="px-3.5 py-2 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 hover:bg-stone-50 transition cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingCinema}
                        className="px-4 py-2 bg-[#D94E32] hover:bg-[#c44228] text-white rounded-xl text-xs font-bold disabled:opacity-50 transition cursor-pointer"
                      >
                        {isSubmittingCinema
                          ? "Menyimpan..."
                          : cinemaForm.id ? "Simpan Perubahan" : "Simpan Lokasi"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ADD / EDIT USER / STAFF MODAL (Admin -> All Users/Staff, Admin Cabang -> Kasir) */}
            {userModalOpen && (isAdmin || isCinemaOfficer) && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">
                        {editingUserId
                          ? isCinemaOfficer
                            ? "Edit Akun Kasir"
                            : "Edit Akun Pengguna & Staf"
                          : isCinemaOfficer
                            ? "Tambah Akun Kasir"
                            : "Tambah Akun Pengguna"}
                      </h3>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        {editingUserId
                          ? "Perbarui profil, penugasan cabang, atau atur password baru untuk akun ini."
                          : isCinemaOfficer
                            ? "Buat akun kasir / petugas gate untuk cabang Anda."
                            : "Tambahkan Admin Cabang atau staf untuk cabang bioskop."}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setUserModalOpen(false);
                        setEditingUserId(null);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        placeholder={isCinemaOfficer ? "Contoh: Rina Kasir" : "Contoh: Budi Admin Cabang"}
                        value={userForm.name}
                        onChange={(e) => setUserForm((prev) => ({ ...prev, name: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[var(--brand-primary-dark)]"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Email</label>
                        <input
                          type="email"
                          placeholder={`staff@${BRAND_SLUG}.id`}
                          value={userForm.email}
                          onChange={(e) => setUserForm((prev) => ({ ...prev, email: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[var(--brand-primary-dark)]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">No. Telepon</label>
                        <input
                          type="tel"
                          placeholder="081234567890"
                          value={userForm.phoneNumber}
                          onChange={(e) => setUserForm((prev) => ({ ...prev, phoneNumber: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:border-[var(--brand-primary-dark)]"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {editingUserId ? "Password Baru (Opsional)" : "Password Login"}
                      </label>
                      <input
                        type="password"
                        placeholder={
                          editingUserId
                            ? "Kosongkan jika tidak ingin mengubah password (min. 6 karakter)"
                            : "Minimal 6 karakter"
                        }
                        value={userForm.password}
                        onChange={(e) => setUserForm((prev) => ({ ...prev, password: e.target.value }))}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[var(--brand-primary-dark)]"
                        required={!editingUserId}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Role Akun</label>
                        {isCinemaOfficer ? (
                          <input
                            type="text"
                            value="Kasir Cabang"
                            disabled
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-600 font-semibold"
                          />
                        ) : (
                          <select
                            value={userForm.role}
                            onChange={(e) => setUserForm((prev) => ({ ...prev, role: e.target.value }))}
                            className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[var(--brand-primary-dark)]"
                          >
                            <option value="OFFICER">Admin Cabang</option>
                            <option value="KASIR">Kasir Cabang</option>
                            <option value="ADMIN">Admin Pusat</option>
                            {editingUserId && userForm.role === "USER" && <option value="USER">Member</option>}
                          </select>
                        )}
                      </div>

                      {userForm.role !== "ADMIN" && userForm.role !== "USER" && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Lokasi Studyholic</label>
                          {isCinemaOfficer && currentUser?.cinemaId ? (
                            <input
                              type="text"
                              value={
                                dashboardData?.cinemas?.find((c) => Number(c.id) === Number(currentUser.cinemaId))?.name ||
                                "Cabang Anda"
                              }
                              disabled
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-600 font-semibold truncate"
                            />
                          ) : (
                            <select
                              value={userForm.cinemaId}
                              onChange={(e) => setUserForm((prev) => ({ ...prev, cinemaId: e.target.value }))}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[var(--brand-primary-dark)]"
                              required
                            >
                              {dashboardData?.cinemas?.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setUserModalOpen(false)}
                        className="px-3.5 py-2 border border-slate-200 rounded-xl font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingUser}
                        className="px-4 py-2 bg-[var(--brand-primary-dark)] hover:bg-[var(--brand-primary-darker)] text-white rounded-xl font-bold disabled:opacity-50"
                      >
                        {isSubmittingUser ? "Menyimpan..." : isCinemaOfficer ? "Simpan Akun Kasir" : "Simpan Akun"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Real-time Non-blocking Notification Toast (Zero Browser Alert / Pure Craft) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-start gap-3 rounded-2xl border bg-[#121215]/95 text-white p-4 shadow-2xl backdrop-blur-md max-w-sm transition-all duration-150"
          style={{
            borderColor:
              toast.type === "error"
                ? "#EF4444"
                : toast.type === "warning"
                  ? "var(--brand-accent-light)"
                  : "var(--brand-accent)",
          }}
        >
          <div className="shrink-0 mt-0.5">
            {toast.type === "success" && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs">
                <IconCheck className="w-3.5 h-3.5" />
              </span>
            )}
            {toast.type === "warning" && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 font-bold text-xs">
                <IconAlert className="w-3.5 h-3.5" />
              </span>
            )}
            {toast.type === "error" && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500/20 text-rose-400 font-bold text-xs">
                <IconClose className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0 pr-1">
            <p className="font-semibold text-xs text-white leading-tight">
              {toast.title}
            </p>
            <p className="mt-1 text-[11px] text-zinc-300 leading-snug">
              {toast.message}
            </p>
          </div>
          <button
            onClick={() => setToast(null)}
            className="p-1 -mr-1 -mt-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            aria-label="Tutup notifikasi"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
