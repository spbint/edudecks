type Member = { id: string; role?: string | null; updatedAt?: string | null; createdAt?: string | null };

function rank(role: Member["role"]) {
  return role === "parent" ? 1 : role === "caregiver" ? 2 : 0;
}

export function compareFamilyMembership(left: Member, right: Member) {
  const leftRank = rank(left.role);
  const rightRank = rank(right.role);

  if (leftRank !== rightRank) return leftRank - rightRank;

  const leftUpdated = Date.parse(left.updatedAt || left.createdAt || "");
  const rightUpdated = Date.parse(right.updatedAt || right.createdAt || "");

  if (!Number.isNaN(leftUpdated) || !Number.isNaN(rightUpdated)) {
    if (Number.isNaN(leftUpdated)) return 1;
    if (Number.isNaN(rightUpdated)) return -1;
    if (leftUpdated !== rightUpdated) return rightUpdated - leftUpdated;
  }

  return left.id.localeCompare(right.id);
}
