import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import { Pedometer } from "expo-sensors";

import type { StepReading } from "@lku/locating-engine";

export type StepPermissionStatus = {
  available: boolean;
  granted: boolean;
  canAskAgain: boolean;
};

export interface StepSensorService {
  checkPermission(): Promise<StepPermissionStatus>;
  requestPermission(): Promise<StepPermissionStatus>;
  subscribe(listener: (reading: StepReading) => void): Promise<() => void>;
}

export class ExpoPedometerService implements StepSensorService {
  async checkPermission(): Promise<StepPermissionStatus> {
    const [available, permission] = await Promise.all([
      Pedometer.isAvailableAsync(),
      Pedometer.getPermissionsAsync(),
    ]);
    return {
      available,
      granted: permission.granted,
      canAskAgain: permission.canAskAgain,
    };
  }

  async requestPermission(): Promise<StepPermissionStatus> {
    const permission = await Pedometer.requestPermissionsAsync();
    return {
      available: await Pedometer.isAvailableAsync(),
      granted: permission.granted,
      canAskAgain: permission.canAskAgain,
    };
  }

  async subscribe(
    listener: (reading: StepReading) => void,
  ): Promise<() => void> {
    const status = await this.checkPermission();
    if (!status.available) {
      throw new Error("This device does not provide a step counter.");
    }
    if (!status.granted) {
      throw new Error("Step permission has not been granted.");
    }
    const subscription = Pedometer.watchStepCount(({ steps }) => {
      listener({
        eventId: Crypto.randomUUID(),
        source:
          Platform.OS === "ios" ? "ios_pedometer" : "android_step_counter",
        recordedAtMs: Date.now(),
        cumulativeSteps: steps,
      });
    });
    return () => subscription.remove();
  }
}

export const stepSensorService = new ExpoPedometerService();
