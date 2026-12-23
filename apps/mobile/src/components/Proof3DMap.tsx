import { Canvas } from "@react-three/fiber";

import type { GeographicCoordinate } from "@lku/campus-data";
import { getProof3DCenter, Proof3DScene } from "./Proof3DScene";
import type { ProofCameraPreset } from "./proofCameraPresets";
import { colors } from "../theme/tokens";
import type { MapManifest } from "../types/api";

export function Proof3DMap({
  manifest,
  preset = "home",
  twoD = false,
  routeCoordinates = [],
}: {
  manifest: MapManifest;
  preset?: ProofCameraPreset;
  twoD?: boolean;
  routeCoordinates?: readonly GeographicCoordinate[];
}) {
  const target = getProof3DCenter(manifest, routeCoordinates);
  return (
    <Canvas
      camera={{
        fov: 48,
        far: 1200,
        near: 0.1,
        position: [target[0], target[1] + 181, target[2] + 258],
      }}
      dpr={[1, 2]}
      frameloop="demand"
      gl={{ preserveDrawingBuffer: true }}
      onCreated={({ camera, invalidate }) => {
        camera.lookAt(target[0], target[1], target[2]);
        camera.updateProjectionMatrix();
        invalidate();
      }}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: colors.light.appBackground,
      }}
    >
      <Proof3DScene
        manifest={manifest}
        preset={preset}
        twoD={twoD}
        routeCoordinates={routeCoordinates}
      />
    </Canvas>
  );
}
