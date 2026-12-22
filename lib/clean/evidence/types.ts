export type CleanEvidenceEntry = {
  id: string;
  familyId: string;
  learnerId: string;
  participantLearnerIds?: string[];
  participantLearnerCount?: number;
  verifiedIndividual?: boolean;
  programId: string | null;
  calendarItemId: string | null;
  observedOn: string;
  title: string | null;
  whatHappened: string;
  reflection: string | null;
  learningArea: string | null;
  curriculumNodeIds: string[];
  attachmentUrls: string[];
  imageUrl: string | null;
  captureSource?: string | null;
  includeInPortfolio: boolean;
  includeInReport: boolean;
  createdByUserId: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export type CleanEvidenceEntryInput = {
  learnerId: string;
  participantLearnerIds?: string[];
  observedOn: string;
  title?: string | null;
  whatHappened: string;
  reflection?: string | null;
  learningArea?: string | null;
  programId?: string | null;
  calendarItemId?: string | null;
  curriculumNodeIds?: string[];
  captureSource?: string | null;
  includeInPortfolio?: boolean;
  includeInReport?: boolean;
};

export type CleanEvidenceEntryUpdate = Partial<CleanEvidenceEntryInput>;

export type CleanEvidenceEntriesOptions = {
  learnerId?: string | null;
  programId?: string | null;
  calendarItemId?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
  limit?: number;
};
