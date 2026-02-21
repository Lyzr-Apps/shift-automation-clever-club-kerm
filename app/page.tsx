'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  FiHome,
  FiPlusCircle,
  FiClock,
  FiFileText,
  FiAlertCircle,
  FiCalendar,
  FiDollarSign,
  FiPlus,
  FiTrash2,
  FiSearch,
  FiDownload,
  FiSend,
  FiCheckCircle,
  FiXCircle,
  FiInfo,
  FiChevronRight,
  FiEye,
  FiLoader,
  FiX,
  FiEdit2,
  FiRefreshCw,
  FiActivity,
} from 'react-icons/fi'

// ---- Constants ----
const SHIFT_AGENT_ID = '699995bd07c56565c384ba9d'
const NOTIFY_AGENT_ID = '699995cdc0124996c6a94b33'
const STORAGE_KEY = 'shift_allowance_batches'

// ---- Types ----
interface ShiftEntry {
  id: string
  employee_name: string
  shift_type: string
  date: string
  hours_worked: number
  remarks: string
}

interface EmployeeResult {
  employee_name: string
  shift_type: string
  date: string
  hours_worked: number
  base_rate: number
  overtime_hours: number
  overtime_rate: number
  regular_pay: number
  overtime_pay: number
  total_allowance: number
  remarks: string
}

interface BatchSummary {
  total_employees: number
  total_allowance: number
  date_range: string
  batch_name: string
}

interface BatchRecord {
  id: string
  batch_name: string
  date_range: string
  start_date: string
  end_date: string
  entries: ShiftEntry[]
  results: EmployeeResult[]
  summary: BatchSummary | null
  status: 'Pending' | 'Calculated' | 'Sent'
  created_at: string
  total_amount: number
  employee_count: number
  xlsx_url: string
}

interface Notification {
  type: 'success' | 'error' | 'info'
  message: string
}

// ---- Helpers ----
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

function formatCurrency(value: number | undefined | null): string {
  if (value == null || isNaN(value)) return '$0.00'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
}

function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return '-'
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function createEmptyEntry(): ShiftEntry {
  return {
    id: generateId(),
    employee_name: '',
    shift_type: 'Day',
    date: '',
    hours_worked: 8,
    remarks: '',
  }
}

function statusBadge(status: string) {
  switch (status) {
    case 'Pending':
      return <span className="inline-flex items-center rounded-full bg-yellow-100 text-yellow-800 px-3 py-1 text-xs font-medium">Pending</span>
    case 'Calculated':
      return <span className="inline-flex items-center rounded-full bg-blue-100 text-blue-800 px-3 py-1 text-xs font-medium">Calculated</span>
    case 'Sent':
      return <span className="inline-flex items-center rounded-full bg-green-100 text-green-800 px-3 py-1 text-xs font-medium">Sent</span>
    default:
      return <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-800 px-3 py-1 text-xs font-medium">{status}</span>
  }
}

// ---- Sample Data ----
function getSampleBatches(): BatchRecord[] {
  return [
    {
      id: 'sample1',
      batch_name: 'Week 7 - Feb 2026',
      date_range: '2026-02-09 to 2026-02-15',
      start_date: '2026-02-09',
      end_date: '2026-02-15',
      entries: [],
      results: [
        { employee_name: 'Alice Johnson', shift_type: 'Night', date: '2026-02-09', hours_worked: 10, base_rate: 35, overtime_hours: 2, overtime_rate: 52.5, regular_pay: 280, overtime_pay: 105, total_allowance: 385, remarks: 'Night shift premium applied' },
        { employee_name: 'Bob Martinez', shift_type: 'Weekend', date: '2026-02-10', hours_worked: 9, base_rate: 37.5, overtime_hours: 1, overtime_rate: 56.25, regular_pay: 300, overtime_pay: 56.25, total_allowance: 356.25, remarks: 'Weekend bonus applied' },
        { employee_name: 'Carol Davis', shift_type: 'Day', date: '2026-02-11', hours_worked: 8, base_rate: 25, overtime_hours: 0, overtime_rate: 37.5, regular_pay: 200, overtime_pay: 0, total_allowance: 200, remarks: 'Standard day shift' },
      ],
      summary: { total_employees: 3, total_allowance: 941.25, date_range: '2026-02-09 to 2026-02-15', batch_name: 'Week 7 - Feb 2026' },
      status: 'Sent',
      created_at: '2026-02-15T10:30:00Z',
      total_amount: 941.25,
      employee_count: 3,
      xlsx_url: '',
    },
    {
      id: 'sample2',
      batch_name: 'Week 8 - Feb 2026',
      date_range: '2026-02-16 to 2026-02-22',
      start_date: '2026-02-16',
      end_date: '2026-02-22',
      entries: [],
      results: [
        { employee_name: 'David Kim', shift_type: 'Overtime', date: '2026-02-16', hours_worked: 12, base_rate: 25, overtime_hours: 4, overtime_rate: 37.5, regular_pay: 200, overtime_pay: 150, total_allowance: 350, remarks: 'Extended overtime shift' },
        { employee_name: 'Eva Chen', shift_type: 'Night', date: '2026-02-17', hours_worked: 8, base_rate: 35, overtime_hours: 0, overtime_rate: 52.5, regular_pay: 280, overtime_pay: 0, total_allowance: 280, remarks: 'Night premium' },
      ],
      summary: { total_employees: 2, total_allowance: 630, date_range: '2026-02-16 to 2026-02-22', batch_name: 'Week 8 - Feb 2026' },
      status: 'Calculated',
      created_at: '2026-02-20T14:00:00Z',
      total_amount: 630,
      employee_count: 2,
      xlsx_url: '',
    },
    {
      id: 'sample3',
      batch_name: 'Week 9 - Feb 2026',
      date_range: '2026-02-23 to 2026-03-01',
      start_date: '2026-02-23',
      end_date: '2026-03-01',
      entries: [
        { id: 's1', employee_name: 'Frank Lee', shift_type: 'Day', date: '2026-02-23', hours_worked: 8, remarks: '' },
      ],
      results: [],
      summary: null,
      status: 'Pending',
      created_at: '2026-02-21T09:00:00Z',
      total_amount: 0,
      employee_count: 1,
      xlsx_url: '',
    },
  ]
}

function getSampleEntries(): ShiftEntry[] {
  return [
    { id: 'se1', employee_name: 'Alice Johnson', shift_type: 'Night', date: '2026-02-21', hours_worked: 10, remarks: 'Covering for Mark' },
    { id: 'se2', employee_name: 'Bob Martinez', shift_type: 'Weekend', date: '2026-02-22', hours_worked: 9, remarks: '' },
    { id: 'se3', employee_name: 'Carol Davis', shift_type: 'Day', date: '2026-02-21', hours_worked: 8, remarks: 'Standard shift' },
  ]
}

// ---- Markdown Renderer ----
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ---- Error Boundary ----
class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- Notification Banner ----
function NotificationBanner({ notification, onDismiss }: { notification: Notification | null; onDismiss: () => void }) {
  if (!notification) return null
  const bgClass = notification.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : notification.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-blue-50 border-blue-200 text-blue-800'
  const IconComp = notification.type === 'success' ? FiCheckCircle : notification.type === 'error' ? FiXCircle : FiInfo
  return (
    <div className={`flex items-center gap-3 p-4 rounded-xl border ${bgClass} mb-6`}>
      <IconComp className="w-5 h-5 flex-shrink-0" />
      <span className="text-sm font-medium flex-1">{notification.message}</span>
      <button onClick={onDismiss} className="hover:opacity-70"><FiX className="w-4 h-4" /></button>
    </div>
  )
}

// ---- Sidebar ----
function AppSidebar({ activePage, setActivePage, activeAgentId }: { activePage: string; setActivePage: (p: string) => void; activeAgentId: string | null }) {
  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: FiHome },
    { key: 'newEntry', label: 'New Entry', icon: FiPlusCircle },
    { key: 'history', label: 'History', icon: FiClock },
  ]
  return (
    <aside className="w-60 border-r border-border fixed left-0 top-0 h-full bg-[hsl(210,40%,97%)] flex flex-col z-30">
      <div className="p-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <FiDollarSign className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-foreground leading-tight">Shift Allowance</h1>
            <p className="text-xs text-muted-foreground">Manager</p>
          </div>
        </div>
      </div>
      <Separator />
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const isActive = activePage === item.key || (activePage === 'review' && item.key === 'newEntry')
          return (
            <button key={item.key} onClick={() => setActivePage(item.key)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${isActive ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}>
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          )
        })}
      </nav>
      <div className="p-4 border-t border-border">
        <div className="bg-white/75 backdrop-blur-md border border-white/20 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2">
            <FiActivity className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground">Agents</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${activeAgentId === SHIFT_AGENT_ID ? 'bg-blue-500 animate-pulse' : 'bg-green-500'}`} />
              <span className="text-[11px] text-muted-foreground leading-tight">Shift Processor</span>
              {activeAgentId === SHIFT_AGENT_ID && <span className="text-[10px] text-blue-600 font-medium">Active</span>}
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${activeAgentId === NOTIFY_AGENT_ID ? 'bg-blue-500 animate-pulse' : 'bg-green-500'}`} />
              <span className="text-[11px] text-muted-foreground leading-tight">Payroll Notifier</span>
              {activeAgentId === NOTIFY_AGENT_ID && <span className="text-[10px] text-blue-600 font-medium">Active</span>}
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}

// ---- Stat Card ----
function StatCard({ icon: Icon, label, value, subtext }: { icon: React.ElementType; label: string; value: string; subtext?: string }) {
  return (
    <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
            <p className="text-2xl font-semibold text-foreground">{value}</p>
            {subtext && <p className="text-xs text-muted-foreground">{subtext}</p>}
          </div>
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <Icon className="w-5 h-5 text-accent-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ---- Dashboard Screen ----
function DashboardScreen({ batches, setActivePage, setViewBatch }: { batches: BatchRecord[]; setActivePage: (p: string) => void; setViewBatch: (b: BatchRecord) => void }) {
  const thisMonth = batches.filter((b) => {
    try { return new Date(b.created_at).getMonth() === new Date().getMonth() } catch { return false }
  })
  const pendingCount = batches.filter((b) => b.status === 'Pending').length
  const lastExport = batches.filter((b) => b.status === 'Sent' || b.status === 'Calculated').sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]
  const totalAllowance = batches.reduce((sum, b) => sum + (b.total_amount || 0), 0)
  const recentBatches = [...batches].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 10)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">Overview of shift allowance processing</p>
        </div>
        <Button onClick={() => setActivePage('newEntry')} className="rounded-lg shadow-md">
          <FiPlusCircle className="w-4 h-4 mr-2" />
          New Entry
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={FiFileText} label="Entries This Month" value={String(thisMonth.length)} subtext={`${batches.length} total`} />
        <StatCard icon={FiAlertCircle} label="Pending Review" value={String(pendingCount)} subtext={pendingCount > 0 ? 'Needs attention' : 'All clear'} />
        <StatCard icon={FiCalendar} label="Last Export" value={lastExport ? formatDate(lastExport.created_at) : 'None'} />
        <StatCard icon={FiDollarSign} label="Total Allowance" value={formatCurrency(totalAllowance)} subtext="All batches" />
      </div>

      <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Recent Batches</CardTitle>
        </CardHeader>
        <CardContent>
          {recentBatches.length === 0 ? (
            <div className="text-center py-12">
              <FiFileText className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">No batches yet. Create your first entry to get started.</p>
              <Button variant="outline" className="mt-4 rounded-lg" onClick={() => setActivePage('newEntry')}>
                <FiPlus className="w-4 h-4 mr-2" />
                Create Entry
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Date</th>
                    <th className="text-left py-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Batch Name</th>
                    <th className="text-center py-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Employees</th>
                    <th className="text-right py-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Amount</th>
                    <th className="text-center py-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</th>
                    <th className="text-right py-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBatches.map((batch, idx) => (
                    <tr key={batch.id} className={`border-b border-border/50 hover:bg-accent/30 transition-colors ${idx % 2 === 0 ? 'bg-white/30' : 'bg-white/10'}`}>
                      <td className="py-3 px-3 text-muted-foreground">{formatDate(batch.created_at)}</td>
                      <td className="py-3 px-3 font-medium text-foreground">{batch.batch_name || '-'}</td>
                      <td className="py-3 px-3 text-center">{batch.employee_count}</td>
                      <td className="py-3 px-3 text-right font-medium">{formatCurrency(batch.total_amount)}</td>
                      <td className="py-3 px-3 text-center">{statusBadge(batch.status)}</td>
                      <td className="py-3 px-3 text-right">
                        <Button variant="ghost" size="sm" className="rounded-lg" onClick={() => setViewBatch(batch)}>
                          <FiEye className="w-3.5 h-3.5 mr-1" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ---- New Entry Screen ----
function NewEntryScreen({
  shiftEntries,
  setShiftEntries,
  batchName,
  setBatchName,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  isCalculating,
  onCalculate,
  notification,
  onDismissNotification,
}: {
  shiftEntries: ShiftEntry[]
  setShiftEntries: React.Dispatch<React.SetStateAction<ShiftEntry[]>>
  batchName: string
  setBatchName: (v: string) => void
  startDate: string
  setStartDate: (v: string) => void
  endDate: string
  setEndDate: (v: string) => void
  isCalculating: boolean
  onCalculate: () => void
  notification: Notification | null
  onDismissNotification: () => void
}) {
  const addRow = () => setShiftEntries((prev) => [...prev, createEmptyEntry()])
  const removeRow = (id: string) => setShiftEntries((prev) => prev.filter((e) => e.id !== id))
  const updateRow = (id: string, field: keyof ShiftEntry, value: string | number) => {
    setShiftEntries((prev) => prev.map((e) => (e.id === id ? { ...e, [field]: value } : e)))
  }

  const validEntries = shiftEntries.filter((e) => e.employee_name.trim() && e.date)
  const canCalculate = batchName.trim() && startDate && endDate && validEntries.length > 0

  return (
    <div className="space-y-6">
      <NotificationBanner notification={notification} onDismiss={onDismissNotification} />
      <div>
        <h2 className="text-2xl font-semibold text-foreground">New Entry</h2>
        <p className="text-sm text-muted-foreground mt-1">Add shift details and calculate allowances</p>
      </div>

      <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Batch Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="batchName" className="text-xs font-medium">Batch Name *</Label>
              <Input id="batchName" placeholder="e.g. Week 10 - Mar 2026" value={batchName} onChange={(e) => setBatchName(e.target.value)} className="rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="startDate" className="text-xs font-medium">Start Date *</Label>
              <Input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="endDate" className="text-xs font-medium">End Date *</Label>
              <Input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-lg" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">Employee Shift Entries</CardTitle>
          <Badge variant="secondary" className="rounded-full">{shiftEntries.length} {shiftEntries.length === 1 ? 'entry' : 'entries'}</Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Employee Name</th>
                  <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Shift Type</th>
                  <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Date</th>
                  <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Hours</th>
                  <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Remarks</th>
                  <th className="text-center py-2 px-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {shiftEntries.map((entry, idx) => (
                  <tr key={entry.id} className={`border-b border-border/50 ${idx % 2 === 0 ? 'bg-white/30' : 'bg-white/10'}`}>
                    <td className="py-2 px-2">
                      <Input placeholder="Full name" value={entry.employee_name} onChange={(e) => updateRow(entry.id, 'employee_name', e.target.value)} className="rounded-lg h-9 text-sm" />
                    </td>
                    <td className="py-2 px-2">
                      <Select value={entry.shift_type} onValueChange={(val) => updateRow(entry.id, 'shift_type', val)}>
                        <SelectTrigger className="rounded-lg h-9 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Day">Day</SelectItem>
                          <SelectItem value="Night">Night</SelectItem>
                          <SelectItem value="Weekend">Weekend</SelectItem>
                          <SelectItem value="Overtime">Overtime</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-2 px-2">
                      <Input type="date" value={entry.date} onChange={(e) => updateRow(entry.id, 'date', e.target.value)} className="rounded-lg h-9 text-sm" />
                    </td>
                    <td className="py-2 px-2 w-24">
                      <Input type="number" min={0} max={24} step={0.5} value={entry.hours_worked} onChange={(e) => updateRow(entry.id, 'hours_worked', parseFloat(e.target.value) || 0)} className="rounded-lg h-9 text-sm" />
                    </td>
                    <td className="py-2 px-2">
                      <Input placeholder="Optional" value={entry.remarks} onChange={(e) => updateRow(entry.id, 'remarks', e.target.value)} className="rounded-lg h-9 text-sm" />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 rounded-lg h-8 w-8 p-0" onClick={() => removeRow(entry.id)} disabled={shiftEntries.length <= 1}>
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button variant="outline" className="mt-4 rounded-lg" onClick={addRow}>
            <FiPlus className="w-4 h-4 mr-2" />
            Add Row
          </Button>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={onCalculate} disabled={!canCalculate || isCalculating} className="rounded-lg shadow-md px-6">
          {isCalculating ? (
            <>
              <FiLoader className="w-4 h-4 mr-2 animate-spin" />
              Calculating...
            </>
          ) : (
            <>
              <FiDollarSign className="w-4 h-4 mr-2" />
              Calculate Allowances
            </>
          )}
        </Button>
      </div>

      {isCalculating && (
        <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
          <CardContent className="p-6">
            <div className="space-y-4">
              <Skeleton className="h-5 w-64" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-3/4" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ---- Review Screen ----
function ReviewScreen({
  currentBatch,
  calculatedResults,
  batchSummary,
  xlsxUrl,
  isNotifying,
  onNotify,
  onRecalculate,
  isCalculating,
  notification,
  onDismissNotification,
  setCalculatedResults,
  recipientEmail,
  setRecipientEmail,
  onBack,
}: {
  currentBatch: BatchRecord | null
  calculatedResults: EmployeeResult[]
  batchSummary: BatchSummary | null
  xlsxUrl: string
  isNotifying: boolean
  onNotify: () => void
  onRecalculate: () => void
  isCalculating: boolean
  notification: Notification | null
  onDismissNotification: () => void
  setCalculatedResults: React.Dispatch<React.SetStateAction<EmployeeResult[]>>
  recipientEmail: string
  setRecipientEmail: (v: string) => void
  onBack: () => void
}) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [hasEdits, setHasEdits] = useState(false)

  const updateResult = (idx: number, field: keyof EmployeeResult, value: string | number) => {
    setCalculatedResults((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)))
    setHasEdits(true)
  }

  const totalAllowance = calculatedResults.reduce((sum, r) => sum + (r?.total_allowance || 0), 0)

  return (
    <div className="space-y-6">
      <NotificationBanner notification={notification} onDismiss={onDismissNotification} />
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button onClick={onBack} className="text-muted-foreground hover:text-foreground transition-colors">
              <FiChevronRight className="w-4 h-4 rotate-180" />
            </button>
            <h2 className="text-2xl font-semibold text-foreground">Review & Export</h2>
          </div>
          <p className="text-sm text-muted-foreground ml-6">Review calculated allowances before exporting</p>
        </div>
        <div className="flex items-center gap-2">
          {hasEdits && (
            <Button variant="outline" className="rounded-lg" onClick={onRecalculate} disabled={isCalculating}>
              {isCalculating ? <FiLoader className="w-4 h-4 mr-2 animate-spin" /> : <FiRefreshCw className="w-4 h-4 mr-2" />}
              Recalculate
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={FiFileText} label="Batch Name" value={batchSummary?.batch_name || currentBatch?.batch_name || '-'} />
        <StatCard icon={FiCalendar} label="Date Range" value={batchSummary?.date_range || currentBatch?.date_range || '-'} />
        <StatCard icon={FiAlertCircle} label="Total Employees" value={String(batchSummary?.total_employees ?? calculatedResults.length)} />
        <StatCard icon={FiDollarSign} label="Total Allowance" value={formatCurrency(batchSummary?.total_allowance ?? totalAllowance)} />
      </div>

      <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">Calculated Results</CardTitle>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <FiEdit2 className="w-3 h-3" /> Click a row to edit
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="w-full">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[1000px]">
                <thead>
                  <tr className="border-b border-border">
                    {['Employee', 'Shift', 'Date', 'Hours', 'Base Rate', 'OT Hours', 'OT Rate', 'Regular Pay', 'OT Pay', 'Total', 'Remarks'].map((h) => (
                      <th key={h} className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {calculatedResults.map((row, idx) => {
                    const isEditing = editingIdx === idx
                    return (
                      <tr key={idx} onClick={() => setEditingIdx(idx)} className={`border-b border-border/50 cursor-pointer transition-colors ${idx % 2 === 0 ? 'bg-white/30' : 'bg-white/10'} ${isEditing ? 'bg-accent/40 ring-1 ring-primary/20' : 'hover:bg-accent/20'}`}>
                        <td className="py-2 px-2 font-medium">{isEditing ? <Input value={row?.employee_name ?? ''} onChange={(e) => updateResult(idx, 'employee_name', e.target.value)} className="h-7 text-xs rounded-md" /> : (row?.employee_name ?? '-')}</td>
                        <td className="py-2 px-2">{row?.shift_type ?? '-'}</td>
                        <td className="py-2 px-2 whitespace-nowrap">{row?.date ?? '-'}</td>
                        <td className="py-2 px-2">{isEditing ? <Input type="number" value={row?.hours_worked ?? 0} onChange={(e) => updateResult(idx, 'hours_worked', parseFloat(e.target.value) || 0)} className="h-7 text-xs rounded-md w-16" /> : (row?.hours_worked ?? 0)}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.base_rate)}</td>
                        <td className="py-2 px-2">{row?.overtime_hours ?? 0}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.overtime_rate)}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.regular_pay)}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.overtime_pay)}</td>
                        <td className="py-2 px-2 font-semibold">{formatCurrency(row?.total_allowance)}</td>
                        <td className="py-2 px-2 text-xs text-muted-foreground max-w-[120px] truncate">{row?.remarks ?? '-'}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border">
                    <td colSpan={9} className="py-3 px-2 text-right font-semibold text-foreground">Grand Total</td>
                    <td className="py-3 px-2 font-bold text-lg text-foreground">{formatCurrency(totalAllowance)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2"><FiDownload className="w-4 h-4" /> Export</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">Download the calculated allowance data as a spreadsheet.</p>
            <Button variant="outline" className="rounded-lg w-full" onClick={() => {
              if (xlsxUrl) {
                window.open(xlsxUrl, '_blank')
              } else {
                const headers = ['Employee', 'Shift Type', 'Date', 'Hours', 'Base Rate', 'OT Hours', 'OT Rate', 'Regular Pay', 'OT Pay', 'Total Allowance', 'Remarks']
                const rows = calculatedResults.map((r) => [r?.employee_name ?? '', r?.shift_type ?? '', r?.date ?? '', r?.hours_worked ?? 0, r?.base_rate ?? 0, r?.overtime_hours ?? 0, r?.overtime_rate ?? 0, r?.regular_pay ?? 0, r?.overtime_pay ?? 0, r?.total_allowance ?? 0, r?.remarks ?? ''].join(','))
                const csv = [headers.join(','), ...rows].join('\n')
                const blob = new Blob([csv], { type: 'text/csv' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = `${batchSummary?.batch_name || 'allowances'}.csv`
                a.click()
                URL.revokeObjectURL(url)
              }
            }}>
              <FiDownload className="w-4 h-4 mr-2" />
              {xlsxUrl ? 'Download Excel (XLSX)' : 'Download CSV'}
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2"><FiSend className="w-4 h-4" /> Notify Payroll</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Send the allowance summary to the payroll/finance team via email.</p>
            <div className="space-y-1.5">
              <Label htmlFor="recipientEmail" className="text-xs font-medium">Recipient Email *</Label>
              <Input id="recipientEmail" type="email" placeholder="finance@company.com" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} className="rounded-lg" />
            </div>
            <Button className="rounded-lg w-full shadow-md" onClick={onNotify} disabled={isNotifying || !recipientEmail.trim()}>
              {isNotifying ? (
                <>
                  <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <FiSend className="w-4 h-4 mr-2" />
                  Send Notification
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---- History Screen ----
function HistoryScreen({ batches, setViewBatch }: { batches: BatchRecord[]; setViewBatch: (b: BatchRecord) => void }) {
  const [search, setSearch] = useState('')
  const [filterStart, setFilterStart] = useState('')
  const [filterEnd, setFilterEnd] = useState('')

  const filtered = batches.filter((b) => {
    const matchSearch = !search || (b.batch_name?.toLowerCase().includes(search.toLowerCase()) || (Array.isArray(b.results) && b.results.some((r) => r?.employee_name?.toLowerCase().includes(search.toLowerCase()))))
    let matchDate = true
    if (filterStart) { try { matchDate = new Date(b.created_at) >= new Date(filterStart) } catch { matchDate = true } }
    if (filterEnd && matchDate) { try { matchDate = new Date(b.created_at) <= new Date(filterEnd + 'T23:59:59') } catch { matchDate = true } }
    return matchSearch && matchDate
  }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">History</h2>
        <p className="text-sm text-muted-foreground mt-1">Browse and search past batch records</p>
      </div>

      <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by batch or employee name" value={search} onChange={(e) => setSearch(e.target.value)} className="rounded-lg pl-9" />
            </div>
            <Input type="date" value={filterStart} onChange={(e) => setFilterStart(e.target.value)} className="rounded-lg" />
            <Input type="date" value={filterEnd} onChange={(e) => setFilterEnd(e.target.value)} className="rounded-lg" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white/75 backdrop-blur-md border border-white/20 shadow-md rounded-xl">
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="text-center py-16">
              <FiClock className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">No matching records found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground uppercase tracking-wide">Batch Name</th>
                    <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground uppercase tracking-wide">Date</th>
                    <th className="text-center py-3 px-4 text-xs font-medium text-muted-foreground uppercase tracking-wide">Employees</th>
                    <th className="text-right py-3 px-4 text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Amount</th>
                    <th className="text-center py-3 px-4 text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</th>
                    <th className="text-right py-3 px-4 text-xs font-medium text-muted-foreground uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((batch, idx) => (
                    <tr key={batch.id} className={`border-b border-border/50 hover:bg-accent/30 transition-colors ${idx % 2 === 0 ? 'bg-white/30' : 'bg-white/10'}`}>
                      <td className="py-3 px-4 font-medium text-foreground">{batch.batch_name || '-'}</td>
                      <td className="py-3 px-4 text-muted-foreground">{formatDate(batch.created_at)}</td>
                      <td className="py-3 px-4 text-center">{batch.employee_count}</td>
                      <td className="py-3 px-4 text-right font-medium">{formatCurrency(batch.total_amount)}</td>
                      <td className="py-3 px-4 text-center">{statusBadge(batch.status)}</td>
                      <td className="py-3 px-4 text-right">
                        <Button variant="ghost" size="sm" className="rounded-lg" onClick={() => setViewBatch(batch)}>
                          <FiEye className="w-3.5 h-3.5 mr-1" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ---- Batch Detail Dialog ----
function BatchDetailDialog({ batch, open, onClose }: { batch: BatchRecord | null; open: boolean; onClose: () => void }) {
  if (!batch) return null
  const results = Array.isArray(batch.results) ? batch.results : []
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span>{batch.batch_name || 'Batch Detail'}</span>
            {statusBadge(batch.status)}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Date Range</p>
              <p className="text-sm font-medium">{batch.date_range || '-'}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Employees</p>
              <p className="text-sm font-medium">{batch.employee_count}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Amount</p>
              <p className="text-sm font-medium">{formatCurrency(batch.total_amount)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Created</p>
              <p className="text-sm font-medium">{formatDate(batch.created_at)}</p>
            </div>
          </div>
          <Separator />
          {results.length > 0 ? (
            <ScrollArea className="w-full">
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[900px]">
                  <thead>
                    <tr className="border-b border-border">
                      {['Employee', 'Shift', 'Date', 'Hours', 'Base Rate', 'OT Hours', 'OT Rate', 'Regular Pay', 'OT Pay', 'Total', 'Remarks'].map((h) => (
                        <th key={h} className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase tracking-wide whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((row, idx) => (
                      <tr key={idx} className={`border-b border-border/50 ${idx % 2 === 0 ? 'bg-white/30' : 'bg-white/10'}`}>
                        <td className="py-2 px-2 font-medium">{row?.employee_name ?? '-'}</td>
                        <td className="py-2 px-2">{row?.shift_type ?? '-'}</td>
                        <td className="py-2 px-2 whitespace-nowrap">{row?.date ?? '-'}</td>
                        <td className="py-2 px-2">{row?.hours_worked ?? 0}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.base_rate)}</td>
                        <td className="py-2 px-2">{row?.overtime_hours ?? 0}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.overtime_rate)}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.regular_pay)}</td>
                        <td className="py-2 px-2">{formatCurrency(row?.overtime_pay)}</td>
                        <td className="py-2 px-2 font-semibold">{formatCurrency(row?.total_allowance)}</td>
                        <td className="py-2 px-2 text-xs text-muted-foreground max-w-[120px] truncate">{row?.remarks ?? '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollArea>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-6">No calculated results for this batch.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---- Main Page ----
export default function Page() {
  // Navigation
  const [activePage, setActivePage] = useState<string>('dashboard')

  // Batches (persisted)
  const [batches, setBatches] = useState<BatchRecord[]>([])

  // New Entry form
  const [batchName, setBatchName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [shiftEntries, setShiftEntries] = useState<ShiftEntry[]>([createEmptyEntry()])

  // Calculated results
  const [calculatedResults, setCalculatedResults] = useState<EmployeeResult[]>([])
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null)
  const [xlsxUrl, setXlsxUrl] = useState('')
  const [currentBatchId, setCurrentBatchId] = useState('')

  // Email
  const [recipientEmail, setRecipientEmail] = useState('')

  // Loading states
  const [isCalculating, setIsCalculating] = useState(false)
  const [isNotifying, setIsNotifying] = useState(false)

  // Notifications
  const [notification, setNotification] = useState<Notification | null>(null)

  // Dialogs
  const [viewBatch, setViewBatch] = useState<BatchRecord | null>(null)

  // Sample data toggle
  const [sampleData, setSampleData] = useState(false)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Load from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) setBatches(parsed)
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(batches))
    } catch {
      // ignore storage errors
    }
  }, [batches])

  // Auto-dismiss notifications
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [notification])

  // Handle sample data toggle
  useEffect(() => {
    if (sampleData) {
      setBatches((prev) => {
        const hasSample = prev.some((b) => b.id.startsWith('sample'))
        if (hasSample) return prev
        return [...getSampleBatches(), ...prev]
      })
      setShiftEntries(getSampleEntries())
      setBatchName('Week 10 - Mar 2026')
      setStartDate('2026-03-02')
      setEndDate('2026-03-08')
    } else {
      setBatches((prev) => prev.filter((b) => !b.id.startsWith('sample')))
      setShiftEntries([createEmptyEntry()])
      setBatchName('')
      setStartDate('')
      setEndDate('')
    }
  }, [sampleData])

  // View batch handler
  const handleViewBatch = useCallback((batch: BatchRecord) => {
    setViewBatch(batch)
  }, [])

  // Calculate allowances
  const handleCalculate = useCallback(async () => {
    setIsCalculating(true)
    setActiveAgentId(SHIFT_AGENT_ID)
    setNotification(null)

    const validEntries = shiftEntries.filter((e) => e.employee_name.trim() && e.date)

    const employeeLines = validEntries.map((e) => `- Employee: ${e.employee_name}, Shift Type: ${e.shift_type}, Date: ${e.date}, Hours Worked: ${e.hours_worked}, Remarks: ${e.remarks || 'None'}`).join('\n')

    const message = `Calculate shift allowances for the following batch:
Batch Name: ${batchName}
Date Range: ${startDate} to ${endDate}

Employee Shift Details:
${employeeLines}

Please calculate allowances based on configured rules (Day: $25/hr, Night: $35/hr, Weekend: $37.50/hr, Overtime: 1.5x after 8hrs).`

    try {
      const result = await callAIAgent(message, SHIFT_AGENT_ID)
      setActiveAgentId(null)

      if (result?.success) {
        let data = result?.response?.result
        if (typeof data === 'string') {
          try { data = JSON.parse(data) } catch { /* keep as string */ }
        }

        const summary: BatchSummary = {
          total_employees: data?.batch_summary?.total_employees ?? validEntries.length,
          total_allowance: data?.batch_summary?.total_allowance ?? 0,
          date_range: data?.batch_summary?.date_range ?? `${startDate} to ${endDate}`,
          batch_name: data?.batch_summary?.batch_name ?? batchName,
        }

        const employees: EmployeeResult[] = Array.isArray(data?.employees)
          ? data.employees.map((emp: any) => ({
              employee_name: emp?.employee_name ?? '',
              shift_type: emp?.shift_type ?? '',
              date: emp?.date ?? '',
              hours_worked: emp?.hours_worked ?? 0,
              base_rate: emp?.base_rate ?? 0,
              overtime_hours: emp?.overtime_hours ?? 0,
              overtime_rate: emp?.overtime_rate ?? 0,
              regular_pay: emp?.regular_pay ?? 0,
              overtime_pay: emp?.overtime_pay ?? 0,
              total_allowance: emp?.total_allowance ?? 0,
              remarks: emp?.remarks ?? '',
            }))
          : []

        const files = result?.module_outputs?.artifact_files
        const fileUrl = Array.isArray(files) && files.length > 0 ? (files[0]?.file_url ?? '') : ''

        setBatchSummary(summary)
        setCalculatedResults(employees)
        setXlsxUrl(fileUrl)

        const batchId = generateId()
        setCurrentBatchId(batchId)

        const newBatch: BatchRecord = {
          id: batchId,
          batch_name: batchName,
          date_range: `${startDate} to ${endDate}`,
          start_date: startDate,
          end_date: endDate,
          entries: validEntries,
          results: employees,
          summary: summary,
          status: 'Calculated',
          created_at: new Date().toISOString(),
          total_amount: summary.total_allowance,
          employee_count: employees.length || validEntries.length,
          xlsx_url: fileUrl,
        }

        setBatches((prev) => [newBatch, ...prev])
        setActivePage('review')
        setNotification({ type: 'success', message: `Allowances calculated for ${employees.length} employees. Total: ${formatCurrency(summary.total_allowance)}` })
      } else {
        setNotification({ type: 'error', message: result?.error || result?.response?.message || 'Failed to calculate allowances. Please try again.' })
      }
    } catch {
      setActiveAgentId(null)
      setNotification({ type: 'error', message: 'An unexpected error occurred while calculating allowances.' })
    }

    setIsCalculating(false)
  }, [shiftEntries, batchName, startDate, endDate])

  // Recalculate
  const handleRecalculate = useCallback(async () => {
    setIsCalculating(true)
    setActiveAgentId(SHIFT_AGENT_ID)

    const employeeLines = calculatedResults.map((e) => `- Employee: ${e?.employee_name ?? ''}, Shift Type: ${e?.shift_type ?? ''}, Date: ${e?.date ?? ''}, Hours Worked: ${e?.hours_worked ?? 0}, Remarks: ${e?.remarks ?? 'None'}`).join('\n')

    const message = `Recalculate shift allowances for the following batch (corrections applied):
Batch Name: ${batchSummary?.batch_name ?? batchName}
Date Range: ${batchSummary?.date_range ?? `${startDate} to ${endDate}`}

Employee Shift Details:
${employeeLines}

Please recalculate allowances based on configured rules (Day: $25/hr, Night: $35/hr, Weekend: $37.50/hr, Overtime: 1.5x after 8hrs).`

    try {
      const result = await callAIAgent(message, SHIFT_AGENT_ID)
      setActiveAgentId(null)

      if (result?.success) {
        let data = result?.response?.result
        if (typeof data === 'string') {
          try { data = JSON.parse(data) } catch { /* keep as-is */ }
        }

        const summary: BatchSummary = {
          total_employees: data?.batch_summary?.total_employees ?? calculatedResults.length,
          total_allowance: data?.batch_summary?.total_allowance ?? 0,
          date_range: data?.batch_summary?.date_range ?? batchSummary?.date_range ?? '',
          batch_name: data?.batch_summary?.batch_name ?? batchSummary?.batch_name ?? '',
        }

        const employees: EmployeeResult[] = Array.isArray(data?.employees) ? data.employees.map((emp: any) => ({
          employee_name: emp?.employee_name ?? '',
          shift_type: emp?.shift_type ?? '',
          date: emp?.date ?? '',
          hours_worked: emp?.hours_worked ?? 0,
          base_rate: emp?.base_rate ?? 0,
          overtime_hours: emp?.overtime_hours ?? 0,
          overtime_rate: emp?.overtime_rate ?? 0,
          regular_pay: emp?.regular_pay ?? 0,
          overtime_pay: emp?.overtime_pay ?? 0,
          total_allowance: emp?.total_allowance ?? 0,
          remarks: emp?.remarks ?? '',
        })) : calculatedResults

        const files = result?.module_outputs?.artifact_files
        const fileUrl = Array.isArray(files) && files.length > 0 ? (files[0]?.file_url ?? '') : xlsxUrl

        setBatchSummary(summary)
        setCalculatedResults(employees)
        setXlsxUrl(fileUrl)

        setBatches((prev) => prev.map((b) => b.id === currentBatchId ? { ...b, results: employees, summary, total_amount: summary.total_allowance, employee_count: employees.length, xlsx_url: fileUrl } : b))

        setNotification({ type: 'success', message: 'Allowances recalculated successfully.' })
      } else {
        setNotification({ type: 'error', message: result?.error || 'Failed to recalculate. Please try again.' })
      }
    } catch {
      setActiveAgentId(null)
      setNotification({ type: 'error', message: 'An unexpected error occurred during recalculation.' })
    }

    setIsCalculating(false)
  }, [calculatedResults, batchSummary, batchName, startDate, endDate, currentBatchId, xlsxUrl])

  // Notify payroll
  const handleNotify = useCallback(async () => {
    if (!recipientEmail.trim()) return
    setIsNotifying(true)
    setActiveAgentId(NOTIFY_AGENT_ID)
    setNotification(null)

    const totalAllowance = calculatedResults.reduce((sum, r) => sum + (r?.total_allowance || 0), 0)

    const employeeDetails = calculatedResults.map((r) => `- ${r?.employee_name ?? 'Unknown'}: ${r?.shift_type ?? '-'}, ${r?.hours_worked ?? 0}hrs, Allowance: ${formatCurrency(r?.total_allowance)}`).join('\n')

    const message = `Send a payroll notification email to ${recipientEmail} with the following shift allowance summary:

Batch Name: ${batchSummary?.batch_name ?? batchName}
Date Range: ${batchSummary?.date_range ?? `${startDate} to ${endDate}`}
Total Employees: ${batchSummary?.total_employees ?? calculatedResults.length}
Total Allowance: ${formatCurrency(batchSummary?.total_allowance ?? totalAllowance)}

Employee Details:
${employeeDetails}

Please send this summary to the finance/payroll team at ${recipientEmail}.`

    try {
      const result = await callAIAgent(message, NOTIFY_AGENT_ID)
      setActiveAgentId(null)

      if (result?.success) {
        let data = result?.response?.result
        if (typeof data === 'string') {
          try { data = JSON.parse(data) } catch { /* keep as-is */ }
        }

        const sentTo = data?.email_sent_to ?? recipientEmail
        const statusMsg = data?.message ?? data?.summary ?? 'Notification sent successfully'

        setBatches((prev) => prev.map((b) => b.id === currentBatchId ? { ...b, status: 'Sent' as const } : b))
        setNotification({ type: 'success', message: `Email sent to ${sentTo}. ${statusMsg}` })
      } else {
        setNotification({ type: 'error', message: result?.error || 'Failed to send notification. Please try again.' })
      }
    } catch {
      setActiveAgentId(null)
      setNotification({ type: 'error', message: 'An unexpected error occurred while sending notification.' })
    }

    setIsNotifying(false)
  }, [recipientEmail, calculatedResults, batchSummary, batchName, startDate, endDate, currentBatchId])

  const resetNewEntry = () => {
    setBatchName('')
    setStartDate('')
    setEndDate('')
    setShiftEntries([createEmptyEntry()])
    setCalculatedResults([])
    setBatchSummary(null)
    setXlsxUrl('')
    setCurrentBatchId('')
    setRecipientEmail('')
  }

  const handleNavChange = (page: string) => {
    if (page === 'newEntry') resetNewEntry()
    setActivePage(page)
    setNotification(null)
  }

  return (
    <PageErrorBoundary>
      <div className="flex h-screen bg-background text-foreground">
        <AppSidebar activePage={activePage} setActivePage={handleNavChange} activeAgentId={activeAgentId} />

        <main className="ml-60 flex-1 overflow-auto bg-gradient-to-br from-[hsl(210,20%,97%)] via-[hsl(220,25%,95%)] to-[hsl(230,15%,97%)]">
          <div className="p-6 max-w-[1400px] mx-auto">
            {/* Top bar with sample toggle */}
            <div className="flex items-center justify-end mb-6">
              <div className="flex items-center gap-2">
                <Label htmlFor="sampleToggle" className="text-xs font-medium text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch id="sampleToggle" checked={sampleData} onCheckedChange={setSampleData} />
              </div>
            </div>

            {/* Active agent indicator */}
            {activeAgentId && (
              <div className="flex items-center gap-2 mb-4 p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm">
                <FiLoader className="w-4 h-4 animate-spin" />
                <span className="font-medium">
                  {activeAgentId === SHIFT_AGENT_ID ? 'Shift Allowance Processor Agent' : 'Payroll Notification Agent'} is processing...
                </span>
              </div>
            )}

            {/* Page Content */}
            {activePage === 'dashboard' && (
              <DashboardScreen batches={batches} setActivePage={handleNavChange} setViewBatch={handleViewBatch} />
            )}

            {activePage === 'newEntry' && (
              <NewEntryScreen
                shiftEntries={shiftEntries}
                setShiftEntries={setShiftEntries}
                batchName={batchName}
                setBatchName={setBatchName}
                startDate={startDate}
                setStartDate={setStartDate}
                endDate={endDate}
                setEndDate={setEndDate}
                isCalculating={isCalculating}
                onCalculate={handleCalculate}
                notification={activePage === 'newEntry' ? notification : null}
                onDismissNotification={() => setNotification(null)}
              />
            )}

            {activePage === 'review' && (
              <ReviewScreen
                currentBatch={batches.find((b) => b.id === currentBatchId) ?? null}
                calculatedResults={calculatedResults}
                batchSummary={batchSummary}
                xlsxUrl={xlsxUrl}
                isNotifying={isNotifying}
                onNotify={handleNotify}
                onRecalculate={handleRecalculate}
                isCalculating={isCalculating}
                notification={activePage === 'review' ? notification : null}
                onDismissNotification={() => setNotification(null)}
                setCalculatedResults={setCalculatedResults}
                recipientEmail={recipientEmail}
                setRecipientEmail={setRecipientEmail}
                onBack={() => handleNavChange('newEntry')}
              />
            )}

            {activePage === 'history' && (
              <HistoryScreen batches={batches} setViewBatch={handleViewBatch} />
            )}
          </div>
        </main>

        {/* Batch detail dialog */}
        <BatchDetailDialog batch={viewBatch} open={viewBatch !== null} onClose={() => setViewBatch(null)} />
      </div>
    </PageErrorBoundary>
  )
}
