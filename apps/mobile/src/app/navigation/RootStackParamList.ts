export type RootStackParamList = {
  Welcome: undefined;
  Home: undefined;
  Search: undefined;
  QRScanner: { sessionId?: string } | undefined;
  RoutePreview: {
    originCheckpointCode: string;
    destinationNodeId: string;
    originScanEventId?: string;
  };
  Navigation: { sessionId: string };
  Summary: { sessionId: string };
  Activity: undefined;
  History: undefined;
  Settings: undefined;
};
