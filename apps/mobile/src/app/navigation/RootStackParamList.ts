export type RootStackParamList = {
  Welcome: undefined;
  Proof3D: undefined;
  Home: undefined;
  Search: undefined;
  LocationDetails: { locationId: string };
  DemoNavigation: {
    originNodeId: string;
    destinationNodeId: string;
    destinationName: string;
    stepFree?: boolean;
  };
  QRScanner: { sessionId?: string } | undefined;
  RoutePreview: {
    originCheckpointCode: string;
    destinationNodeId: string;
    originScanEventId?: string;
    destinationName?: string;
    stepFree?: boolean;
  };
  Navigation: { sessionId: string };
  Summary: { sessionId: string };
  Activity: undefined;
  History: undefined;
  Settings: undefined;
  ComponentPreview: undefined;
};
