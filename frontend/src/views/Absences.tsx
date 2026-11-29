'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, Calendar, Users, UserCheck, UserX, CalendarCheck, FileDown } from 'lucide-react';
import { api, Student } from '../services/api';
import Notification from '../components/Notification';
import { Badge, Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

interface Session {
  session_id: number;
  session_date: string;
  course_name: string;
  class: string;
}

interface AttendanceRecord {
  student_id: number;
  student_name: string;
  email: string;
  status: 'present' | 'absent';
}

interface SessionDetail {
  session: Session;
  total: number;
  present_count: number;
  absent_count: number;
  present_students: AttendanceRecord[];
  absent_students: AttendanceRecord[];
}

export default function Absences() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<number | null>(null);
  const [sessionDetail, setSessionDetail] = useState<SessionDetail | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [classFilter, setClassFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      // Load students for class filter
      const studentsResponse = await api.getAllStudents();
      if (studentsResponse.success) {
        setAllStudents(studentsResponse.students);
      }

      // Load all sessions
      const sessionsData = await api.getAttendanceSessions();
      setSessions(sessionsData.sessions || []);
    } catch (error) {
      setNotification({
        type: 'error',
        message: 'Erreur lors du chargement des données',
      });
    } finally {
      setIsLoading(false);
    }
  };


  const generatePDF = (detail: SessionDetail) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const generatedAt = new Date().toLocaleString('fr-FR');
    const sessionDate = new Date(detail.session.session_date).toLocaleDateString('fr-FR');

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Attendance report', margin, 17);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Session #${detail.session.session_id}`, margin, 26);

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(9);
    doc.text(`Class: ${detail.session.class}`, margin, 44);
    const courseLines = doc.splitTextToSize(
      `Course: ${detail.session.course_name}`,
      pageWidth - margin * 2
    );
    doc.text(courseLines, margin, 51);

    const detailsY = 51 + courseLines.length * 5 + 2;
    doc.text(`Date: ${sessionDate}`, margin, detailsY);

    const summaryY = detailsY + 7;
    const summaryGap = 4;
    const summaryWidth = (pageWidth - margin * 2 - summaryGap * 2) / 3;
    const summaryCards = [
      { label: 'Total students', value: detail.total, fill: [241, 245, 249], text: [51, 65, 85] },
      { label: 'Present', value: detail.present_count, fill: [236, 253, 245], text: [4, 120, 87] },
      { label: 'Absent', value: detail.absent_count, fill: [254, 242, 242], text: [185, 28, 28] },
    ];

    summaryCards.forEach((card, index) => {
      const x = margin + index * (summaryWidth + summaryGap);
      doc.setFillColor(card.fill[0], card.fill[1], card.fill[2]);
      doc.roundedRect(x, summaryY, summaryWidth, 18, 2, 2, 'F');
      doc.setTextColor(card.text[0], card.text[1], card.text[2]);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(card.label, x + 3, summaryY + 6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(String(card.value), x + summaryWidth - 3, summaryY + 14, { align: 'right' });
    });

    const students = [...detail.present_students, ...detail.absent_students].sort(
      (a, b) => a.student_name.localeCompare(b.student_name)
    );

    autoTable(doc, {
      startY: summaryY + 25,
      margin: { left: margin, right: margin, top: 14, bottom: 18 },
      head: [['#', 'Student ID', 'Student name', 'Email', 'Status']],
      body: students.map((student, index) => [
        String(index + 1),
        String(student.student_id),
        student.student_name,
        student.email,
        student.status === 'present' ? 'Present' : 'Absent',
      ]),
      theme: 'striped',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 3,
        textColor: [51, 65, 85],
        lineColor: [226, 232, 240],
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 22 },
        4: { cellWidth: 24, halign: 'center' },
      },
      didDrawPage: (data) => {
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(`Generated ${generatedAt}`, margin, pageHeight - 8);
        doc.text(`Page ${data.pageNumber}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      },
    });

    doc.save(`attendance-session-${detail.session.session_id}.pdf`);
  };

  const loadSessionDetail = async (sessionId: number) => {
    try {
      const data = await api.getSessionDetail(sessionId);
      // Transform the response to match our interface
        setSessionDetail({
          session: {
            session_id: data.session.session_id,
            session_date: data.session.date,
            course_name: data.session.course,
            class: data.session.class,
          },
          total: data.total,
          present_count: data.present_count,
          absent_count: data.absent_count,
          present_students: data.present_students.map((s: any) => ({
            student_id: s.student_id,
            student_name: s.name,
            email: s.email,
            status: 'present' as const,
          })),
          absent_students: data.absent_students.map((s: any) => ({
            student_id: s.student_id,
            student_name: s.name,
            email: s.email,
            status: 'absent' as const,
          })),
        });
        setSelectedSession(sessionId);
        setShowModal(true);
    } catch (error) {
      setNotification({
        type: 'error',
        message: 'Erreur lors du chargement des détails',
      });
    }
  };

  const uniqueClasses = Array.from(new Set(allStudents.map((s) => s.class).filter(Boolean)));

  const filteredSessions = sessions.filter((session) => {
    if (classFilter && session.class !== classFilter) return false;
    if (searchTerm) {
      return (
        session.course_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        session.class.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return true;
  });

  const filteredAbsentStudents = sessionDetail?.absent_students.filter((student) => {
    if (searchTerm) {
      return (
        student.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        student.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return true;
  }) || [];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="mb-6 border-b border-[#e2e2de] pb-5 dark:border-[#2c3138]">
        <div className="flex items-center gap-3">
          <div className="rounded bg-[#f2f5f8] p-2.5 text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
              Attendance Archive
            </p>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-[#1a1c1b] dark:text-white">
              Absences
            </h1>
            <p className="mt-0.5 text-sm text-[#5a6065] dark:text-slate-400">
              Consultez l&apos;historique des absences par session
            </p>
          </div>
        </div>
      </motion.div>

      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Filters */}
      <motion.div variants={itemVariants} className="card p-4 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#7e848a]" />
            <input
              type="text"
              placeholder="Rechercher par cours ou étudiant..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field pl-9"
            />
          </div>

          <div className="relative">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#7e848a]" />
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="input-field pl-9 appearance-none cursor-pointer"
            >
              <option value="">Filtrer par classe</option>
              {uniqueClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        </div>
      </motion.div>

      {/* Sessions Grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-full card p-12 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#1f3a5f] border-t-transparent mx-auto"></div>
            <p className="text-sm text-[#5a6065] dark:text-slate-400 mt-3">Chargement...</p>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="col-span-full card p-12 text-center">
            <Calendar className="h-10 w-10 text-[#7e848a] mx-auto mb-3" />
            <p className="text-sm text-[#5a6065] dark:text-slate-400">Aucune session trouvée</p>
          </div>
        ) : (
          filteredSessions.map((session) => (
            <button
              key={session.session_id}
              onClick={() => loadSessionDetail(session.session_id)}
              className="rounded-md border border-[#e2e2de] bg-white p-5 text-left transition-colors hover:border-[#1f3a5f]/50 dark:border-[#2c3138] dark:bg-[#1b1f24] dark:hover:border-blue-400/40 group"
            >
              <div className="flex items-start justify-between mb-3 gap-2">
                <div className="flex-1 min-w-0">
                  <h3 className="font-serif text-base font-semibold text-[#1a1c1b] group-hover:text-[#1f3a5f] dark:text-white dark:group-hover:text-blue-300 transition truncate">
                    {session.course_name}
                  </h3>
                  <p className="text-xs font-medium text-[#5a6065] dark:text-slate-400 mt-0.5">
                    {session.class}
                  </p>
                </div>
                <Calendar className="w-4 h-4 text-[#7e848a] shrink-0" />
              </div>
              <div className="flex items-center gap-2 border-t border-[#e2e2de] pt-3 text-xs text-[#7e848a] dark:border-[#2c3138] dark:text-slate-400 tabular-nums">
                <span>{new Date(session.session_date).toLocaleDateString('fr-FR')}</span>
              </div>
            </button>
          ))
        )}
      </motion.div>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        {sessionDetail && (
          <DialogContent className="max-h-[85vh] gap-0 overflow-hidden p-0 sm:max-w-2xl">
            <DialogHeader className="border-b border-[#e2e2de] bg-[#fafaf8] px-6 py-5 pr-14 dark:border-[#2c3138] dark:bg-[#181b1f]">
              <div className="flex items-start gap-3">
                <div className="rounded bg-[#f2f5f8] p-2 text-[#1f3a5f] dark:bg-[#1f3a5f]/30 dark:text-blue-300">
                  <CalendarCheck className="size-5" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="font-serif text-xl">
                    {sessionDetail.session.course_name}
                  </DialogTitle>
                  <DialogDescription className="mt-1 tabular-nums">
                    {sessionDetail.session.class} · {new Date(sessionDetail.session.session_date).toLocaleDateString('fr-FR')} {selectedSession && `· Session #${selectedSession}`}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="min-h-0 space-y-6 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Card size="sm" className="flex-row items-center justify-between gap-3 border-[#e2e2de] bg-[#fafaf8] px-4 py-3 shadow-none dark:border-[#2c3138] dark:bg-[#14171a]">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5a6065] dark:text-slate-400">Total</p>
                    <p className="mt-1 font-serif text-2xl font-semibold leading-none tabular-nums">{sessionDetail.total}</p>
                  </div>
                  <div className="rounded bg-[#efefec] p-2 text-[#5a6065] dark:bg-[#232830] dark:text-slate-300">
                    <Users className="size-4" />
                  </div>
                </Card>
                <Card size="sm" className="flex-row items-center justify-between gap-3 border-[#2f6b4f]/30 bg-[#f2f7f4] px-4 py-3 shadow-none dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#2f6b4f] dark:text-emerald-300">Présents</p>
                    <p className="mt-1 font-serif text-2xl font-semibold leading-none text-[#2f6b4f] dark:text-emerald-300 tabular-nums">
                      {sessionDetail.present_count}
                    </p>
                  </div>
                  <div className="rounded bg-white/80 p-2 text-[#2f6b4f] dark:bg-emerald-900/50 dark:text-emerald-400">
                    <UserCheck className="size-4" />
                  </div>
                </Card>
                <Card size="sm" className="flex-row items-center justify-between gap-3 border-[#9b2c2c]/30 bg-[#faf2f2] px-4 py-3 shadow-none dark:border-rose-900 dark:bg-rose-950/30">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9b2c2c] dark:text-rose-300">Absents</p>
                    <p className="mt-1 font-serif text-2xl font-semibold leading-none text-[#9b2c2c] dark:text-rose-300 tabular-nums">
                      {sessionDetail.absent_count}
                    </p>
                  </div>
                  <div className="rounded bg-white/80 p-2 text-[#9b2c2c] dark:bg-rose-900/50 dark:text-rose-400">
                    <UserX className="size-4" />
                  </div>
                </Card>
              </div>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-base font-semibold">Étudiants absents</h3>
                    <p className="text-xs text-[#5a6065] dark:text-slate-400">
                      Liste des absences enregistrées pour cette séance.
                    </p>
                  </div>
                  <Badge variant="destructive" className="tabular-nums">{filteredAbsentStudents.length}</Badge>
                </div>

                {filteredAbsentStudents.length === 0 ? (
                  <div className="rounded border border-dashed border-[#c8c8c2] p-8 text-center dark:border-[#2c3138]">
                    <UserCheck className="mx-auto mb-2 size-8 text-[#2f6b4f]" />
                    <p className="font-medium">Aucune absence</p>
                    <p className="mt-1 text-sm text-[#5a6065] dark:text-slate-400">
                      Tous les étudiants sont présents.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-md border border-[#e2e2de] dark:border-[#2c3138]">
                    <Table>
                      <TableHeader className="bg-[#fafaf8] dark:bg-[#181b1f]">
                        <TableRow>
                          <TableHead>Étudiant</TableHead>
                          <TableHead>E-mail</TableHead>
                          <TableHead className="text-right">Statut</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAbsentStudents.map((student) => (
                          <TableRow key={student.student_id}>
                            <TableCell className="font-medium">{student.student_name}</TableCell>
                            <TableCell className="text-[#5a6065] dark:text-slate-400">{student.email}</TableCell>
                            <TableCell className="text-right">
                              <Badge variant="destructive">Absent</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>
            </div>

            <DialogFooter className="mx-0 mb-0 rounded-none border-t border-[#e2e2de] bg-[#fafaf8] px-6 py-4 dark:border-[#2c3138] dark:bg-[#181b1f]">
              <Button variant="outline" onClick={() => setShowModal(false)}>
                Fermer
              </Button>
              <Button onClick={() => generatePDF(sessionDetail)}>
                <FileDown data-icon="inline-start" />
                Exporter PDF
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </motion.div>
  );
}
