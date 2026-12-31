import type {
  AssignClassroomModulesRequest,
  CreateClassroomMeetingRequest,
  CreateClassroomRequest,
  CreateLearningSessionRequest,
  GetClassroomAnalyticsRequest,
  GetClassroomMeetingRequest,
  GetClassroomModulesRequest,
  GetClassroomRequest,
  GetClassroomStudentsRequest,
  GetLearningPathRequest,
  GetLearningProgressRequest,
  GetTeacherOverviewRequest,
  ImportStudentsRequest,
  JoinClassroomRequest,
  UpdateLearningSessionRequest
} from "@cumbre/schemas";
import { requireInstitutionActor, type RequestContext } from "@cumbre/api-runtime";
import type { LearningApplicationService } from "../services/learning-service.js";

export class LearningController {
  constructor(private readonly learningService: LearningApplicationService) {}

  startSession = async ({ body, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.createLearningSession(
      requireInstitutionActor(auth),
      body as CreateLearningSessionRequest
    );
  };

  updateSession = async ({ body, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.updateLearningSession(
      requireInstitutionActor(auth),
      body as UpdateLearningSessionRequest
    );
  };

  getProgress = async ({ validatedQuery, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getLearningProgress(
      requireInstitutionActor(auth),
      validatedQuery as GetLearningProgressRequest
    );
  };

  getLearningPath = async ({
    validatedQuery
  }: RequestContext): Promise<unknown> => {
    return this.learningService.getLearningPath(
      validatedQuery as GetLearningPathRequest
    );
  };

  getTeacherOverview = async ({ validatedQuery, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getTeacherOverview(
      requireInstitutionActor(auth),
      validatedQuery as GetTeacherOverviewRequest
    );
  };

  createClassroom = async ({ body, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.createClassroom(
      requireInstitutionActor(auth),
      body as CreateClassroomRequest);
  };

  joinClassroom = async ({ body, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.joinClassroom(
      requireInstitutionActor(auth),
      body as JoinClassroomRequest);
  };

  getClassroom = async ({ validatedParams, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getClassroom(
      requireInstitutionActor(auth),
      validatedParams as GetClassroomRequest
    );
  };

  listTeacherClassrooms = async ({ auth }: RequestContext): Promise<unknown> => {
    return this.learningService.listTeacherClassrooms(requireInstitutionActor(auth));
  };

  importStudents = async ({ body, auth, req }: RequestContext): Promise<unknown> => {
    return this.learningService.importStudents(
      requireInstitutionActor(auth),
      body as ImportStudentsRequest,
      req.headers.authorization
    );
  };

  getClassroomStudents = async ({ validatedParams, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getClassroomStudents(
      requireInstitutionActor(auth),
      validatedParams as GetClassroomStudentsRequest
    );
  };

  assignClassroomModules = async ({ body, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.assignClassroomModules(
      requireInstitutionActor(auth),
      body as AssignClassroomModulesRequest
    );
  };

  getClassroomModules = async ({ validatedParams, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getClassroomModules(
      requireInstitutionActor(auth),
      validatedParams as GetClassroomModulesRequest
    );
  };

  createClassroomMeeting = async ({ body, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.createClassroomMeeting(
      requireInstitutionActor(auth),
      body as CreateClassroomMeetingRequest
    );
  };

  getClassroomMeeting = async ({ validatedParams, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getClassroomMeeting(
      requireInstitutionActor(auth),
      validatedParams as GetClassroomMeetingRequest
    );
  };

  getStudentClassroomWorkspace = async ({ auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getStudentClassroomWorkspace(requireInstitutionActor(auth));
  };

  getClassroomAnalytics = async ({ validatedParams, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.getClassroomAnalytics(
      requireInstitutionActor(auth),
      validatedParams as GetClassroomAnalyticsRequest
    );
  };

  deleteClassroom = async ({ params, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.deleteClassroom(
      requireInstitutionActor(auth),
      params["classroomId"] ?? ""
    );
  };

  searchStudentUsers = async ({ query, auth }: RequestContext): Promise<unknown> => {
    return this.learningService.searchStudentUsers(
      requireInstitutionActor(auth),
      query.get("q") ?? ""
    );
  };
}
