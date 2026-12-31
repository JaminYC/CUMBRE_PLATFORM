import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../generated/prisma/index.js";
import {
  toDomainClassroom,
  toDomainClassroomMeeting,
  toDomainClassroomStudentProfile,
  toDomainEnrollment
} from "../models/learning-mappers.js";

export class ClassroomRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createClassroom(input: {
    tenant: string;
    name: string;
    gradeLevel: string;
    subject: string;
    teacherId: string;
    classCode: string;
    learningPathId?: string;
  }) {
    const record = await this.prisma.classroomRecord.create({
      data: {
        id: randomUUID(),
        tenant: input.tenant,
        name: input.name,
        gradeLevel: input.gradeLevel,
        subject: input.subject,
        teacherId: input.teacherId,
        classCode: input.classCode,
        learningPathId: input.learningPathId
      }
    });

    return toDomainClassroom(record);
  }

  /* La institucion va siempre como argumento obligatorio: si fuera opcional,
     olvidarla en una llamada mezclaria academias sin dar ningun error. */
  async findClassroomById(tenant: string, classroomId: string) {
    const record = await this.prisma.classroomRecord.findFirst({
      where: { id: classroomId, tenant }
    });

    return record ? toDomainClassroom(record) : null;
  }

  async findClassroomByCode(tenant: string, classCode: string) {
    const record = await this.prisma.classroomRecord.findFirst({
      where: { classCode, tenant }
    });

    return record ? toDomainClassroom(record) : null;
  }

  async listClassroomsByTeacher(tenant: string, teacherId: string) {
    const records = await this.prisma.classroomRecord.findMany({
      where: { teacherId, tenant },
      orderBy: { createdAt: "desc" }
    });

    return records.map(toDomainClassroom);
  }

  async listClassroomsByStudentUserId(tenant: string, studentUserId: string) {
    const records = await this.prisma.classroomRecord.findMany({
      where: {
        tenant,
        enrollments: {
          some: {
            student: {
              linkedUserId: studentUserId
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return records.map(toDomainClassroom);
  }

  async updateAssignments(
    classroomId: string,
    input: { moduleIds: string[]; learningPathIds?: string[] }
  ) {
    const record = await this.prisma.classroomRecord.update({
      where: { id: classroomId },
      data: {
        assignedModuleIds: input.moduleIds,
        assignedLearningPathIds: input.learningPathIds ?? []
      }
    });

    return toDomainClassroom(record);
  }

  async isStudentEnrolled(classroomId: string, studentUserId: string) {
    const total = await this.prisma.studentEnrollmentRecord.count({
      where: { classroomId, student: { linkedUserId: studentUserId } }
    });

    return total > 0;
  }

  /** Ficha de un alumno por su cuenta, dentro de la institucion. */
  async findProfileByUserId(tenant: string, linkedUserId: string) {
    const record = await this.prisma.classroomStudentProfileRecord.findFirst({
      where: { tenant, linkedUserId }
    });

    return record ? toDomainClassroomStudentProfile(record) : null;
  }

  /** Ficha con cuenta y ese correo, dentro de la institucion. */
  async findProfileByEmail(tenant: string, email: string) {
    const record = await this.prisma.classroomStudentProfileRecord.findFirst({
      where: { tenant, email, linkedUserId: { not: null } }
    });

    return record ? toDomainClassroomStudentProfile(record) : null;
  }

  async ensureStudentProfile(input: {
    tenant: string;
    name: string;
    email?: string;
    gradeLevel: string;
    createdByTeacher: boolean;
    linkedUserId?: string;
    generatedCredential?: string;
  }) {
    if (input.linkedUserId) {
      const existing = await this.prisma.classroomStudentProfileRecord.findUnique({
        where: { linkedUserId: input.linkedUserId }
      });

      if (existing) {
        const updated = await this.prisma.classroomStudentProfileRecord.update({
          where: { id: existing.id },
          data: {
            name: input.name,
            email: input.email,
            gradeLevel: input.gradeLevel,
            createdByTeacher: input.createdByTeacher,
            generatedCredential: input.generatedCredential ?? existing.generatedCredential
          }
        });

        return {
          profile: toDomainClassroomStudentProfile(updated),
          generatedCredential: updated.generatedCredential ?? undefined
        };
      }
    }

    const created = await this.prisma.classroomStudentProfileRecord.create({
      data: {
        id: randomUUID(),
        tenant: input.tenant,
        name: input.name,
        email: input.email,
        gradeLevel: input.gradeLevel,
        createdByTeacher: input.createdByTeacher,
        linkedUserId: input.linkedUserId,
        generatedCredential: input.generatedCredential
      }
    });

    return {
      profile: toDomainClassroomStudentProfile(created),
      generatedCredential: created.generatedCredential ?? undefined
    };
  }

  async createEnrollment(input: {
    classroomId: string;
    studentId: string;
    status: string;
    joinedAt?: string;
  }) {
    const existing = await this.prisma.studentEnrollmentRecord.findFirst({
      where: {
        classroomId: input.classroomId,
        studentId: input.studentId
      }
    });

    const record = existing
      ? await this.prisma.studentEnrollmentRecord.update({
          where: { id: existing.id },
          data: {
            status: input.status,
            joinedAt: input.joinedAt ? new Date(input.joinedAt) : existing.joinedAt
          }
        })
      : await this.prisma.studentEnrollmentRecord.create({
          data: {
            id: randomUUID(),
            classroomId: input.classroomId,
            studentId: input.studentId,
            status: input.status,
            joinedAt: input.joinedAt ? new Date(input.joinedAt) : undefined
          }
        });

    return toDomainEnrollment(record);
  }

  async findEnrollmentByClassroomAndStudent(classroomId: string, studentId: string) {
    const record = await this.prisma.studentEnrollmentRecord.findFirst({
      where: { classroomId, studentId }
    });

    return record ? toDomainEnrollment(record) : null;
  }

  async listRoster(classroomId: string) {
    const records = await this.prisma.studentEnrollmentRecord.findMany({
      where: { classroomId },
      include: {
        student: true
      },
      orderBy: {
        createdAt: "asc"
      }
    });

    return records.map((record) => ({
      classroomId: record.classroomId,
      student: toDomainClassroomStudentProfile(record.student),
      enrollment: toDomainEnrollment(record),
      generatedCredential: record.student.generatedCredential ?? undefined
    }));
  }

  async createMeeting(input: {
    classroomId: string;
    provider: string;
    title: string;
    description?: string;
    scheduledAt: string;
    meetingUrl: string;
    createdByTeacherId: string;
  }) {
    await this.prisma.classroomMeetingRecord.deleteMany({
      where: { classroomId: input.classroomId }
    });

    const record = await this.prisma.classroomMeetingRecord.create({
      data: {
        id: randomUUID(),
        classroomId: input.classroomId,
        provider: input.provider,
        title: input.title,
        description: input.description,
        scheduledAt: new Date(input.scheduledAt),
        meetingUrl: input.meetingUrl,
        createdByTeacherId: input.createdByTeacherId
      }
    });

    return toDomainClassroomMeeting(record);
  }

  async getLatestMeeting(classroomId: string) {
    const record = await this.prisma.classroomMeetingRecord.findFirst({
      where: { classroomId },
      orderBy: { scheduledAt: "desc" }
    });

    return record ? toDomainClassroomMeeting(record) : null;
  }

  async deleteClassroom(classroomId: string) {
    await this.prisma.classroomRecord.delete({
      where: { id: classroomId }
    });
  }

  async searchStudentProfiles(tenant: string, query: string) {
    const records = await this.prisma.classroomStudentProfileRecord.findMany({
      where: {
        tenant,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } }
        ]
      },
      take: 10,
      orderBy: { name: "asc" }
    });

    return records.map(toDomainClassroomStudentProfile);
  }
}
