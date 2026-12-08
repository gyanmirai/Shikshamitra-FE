export interface FixtureWrite {
  method: string;
  path: string;
  body: Record<string, unknown>;
}

export function createRoomFixture() {
  let building = {
    id: 'synthetic-building',
    buildingName: 'Test Building',
    description: 'Synthetic building for local browser validation.',
    totalFloors: 1,
    floors: [
      {
        id: 'synthetic-floor',
        floorNo: 1,
        floorName: 'Test Floor',
        totalRoom: 1,
        roomCount: 1,
      },
    ],
  };
  let features = [
    { id: 'synthetic-feature', name: 'Projector' },
    { id: 'synthetic-feature-whiteboard', name: 'Whiteboard' },
  ];
  const writes: FixtureWrite[] = [];
  return {
    writes,
    respond(method: string, path: string, body: Record<string, unknown> = {}) {
      if (path === '/fixture/writes') return { status: 200, json: writes };
      if (method === 'GET' && path === '/api/institute-setup/buildings') {
        return { status: 200, json: [building] };
      }
      if (method === 'GET' && path === `/api/institute-setup/buildings/${building.id}`) {
        return { status: 200, json: building };
      }
      if (method === 'GET' && path === '/api/app/room-type') {
        return {
          status: 200,
          json: { totalCount: 1, items: [{ id: 'synthetic-type', roomTypeName: 'Classroom' }] },
        };
      }
      const cataloguePath = '/api/institute-setup/rooms/features';
      if (method === 'GET' && path === cataloguePath) {
        return { status: 200, json: { items: features } };
      }
      if (method === 'GET' && path === '/api/app/institute-field-formatting/rooms') {
        return { status: 200, json: { fields: { roomName: 0, featureName: 0 } } };
      }
      const feature = features.find((entry) => path === `${cataloguePath}/${entry.id}`);
      if (method === 'PUT' && feature) {
        writes.push({ method, path, body });
        feature.name = String(body.name);
        return { status: 200, json: feature };
      }
      if (method === 'DELETE' && feature) {
        writes.push({ method, path, body });
        features = features.filter((entry) => entry.id !== feature.id);
        return { status: 204 };
      }
      if (method === 'PUT' && path === `/api/institute-setup/buildings/${building.id}`) {
        writes.push({ method, path, body });
        const floors = body.floorsToAdd as Omit<(typeof building.floors)[number], 'id' | 'roomCount'>[];
        building = {
          ...building,
          totalFloors: building.floors.length + floors.length,
          floors: [
            ...building.floors,
            ...floors.map((floor) => ({ ...floor, id: `synthetic-floor-${floor.floorNo}`, roomCount: 0 })),
          ],
        };
        return { status: 200, json: building };
      }
      if (method === 'POST' && path === '/api/institute-setup/rooms') {
        writes.push({ method, path, body });
        return { status: 200, json: { ...body, id: 'synthetic-created-room' } };
      }
      return { status: 404, json: { error: `Unknown synthetic route: ${method} ${path}` } };
    },
  };
}
