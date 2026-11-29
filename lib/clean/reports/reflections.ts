import type { CleanReport, CleanReportSection } from "./types";

export const reflectionKeys = {
  learner: "learning_record_learner_reflection_v1",
  parent: "learning_record_parent_reflection_v1",
} as const;
export type ReflectionVoice = keyof typeof reflectionKeys;
export const dictatedHeading = "Learner reflection (dictated)";
export const dictatedAttribution = "Typed by a parent in the learner’s own words";

export function isReportReflection(section: CleanReportSection) {
  return section.sectionKey === reflectionKeys.learner || section.sectionKey === reflectionKeys.parent;
}

export function sectionsForReport(sections: CleanReportSection[], report: CleanReport) {
  return sections.filter(section =>
    section.reportId === report.id && section.learnerId === report.learnerId && section.familyId === report.familyId);
}

export function openingReflections(sections: CleanReportSection[], learnerName: string) {
  return (["learner", "parent"] as const).flatMap(voice => {
    const section = sections.find(item => item.sectionKey === reflectionKeys[voice]);
    if (!section?.content.trim()) return [];
    return [{
      voice, text: section.content,
      title: voice === "parent" ? "Parent reflection" : `In ${learnerName}’s words`,
      attribution: voice === "learner" && section.heading === dictatedHeading ? dictatedAttribution : null,
    }];
  });
}
