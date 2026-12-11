/** 어드민 출석 관리 경로. `sessionId`를 주면 해당 세션 카드를 펼친 상태로 진입 */
function buildAdminAttendancePath(clubId: string | null, sessionId?: number): string {
  const path = `/${clubId}/admin/attendance`;
  return sessionId === undefined ? path : `${path}?sessionId=${sessionId}`;
}

export { buildAdminAttendancePath };
