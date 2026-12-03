import { Injectable } from '@angular/core';
import * as faceapi from 'face-api.js';

export type FaceDetectionWithLandmarksAndExpressions = faceapi.WithFaceLandmarks<faceapi.WithFaceExpressions<{ detection: faceapi.FaceDetection }>>;

@Injectable({
  providedIn: 'root'
})
export class FaceTrackingService {
  private video: HTMLVideoElement;
  private isModelLoaded = false;

  getRotation(landmarks: faceapi.FaceLandmarks68): [number, number] {
    // Get points for nose and chin
    const nose = landmarks.positions[6];  // Nose tip (index 6)
    const chin = landmarks.positions[8]; // Chin (index 8)

    // Get points for left and right eye to calculate yaw
    const leftEye = landmarks.positions[36];
    const rightEye = landmarks.positions[45];

    // Calculate pitch (head tilt) from nose and chin using Point.x / Point.y
    const pitch = Math.atan2(chin.y - nose.y, chin.x - nose.x);

    // Calculate yaw (head turn) from eyes using Point.x / Point.y
    const yaw = Math.atan2(rightEye.x - leftEye.x, rightEye.y - leftEye.y);

    return [pitch, yaw];
  }

  constructor() {
    this.video = document.createElement('video');
    this.video.width = 300;
    this.video.height = 200;
  }

  // Expose the internal video element so callers can show it for debugging
  getVideoElement(): HTMLVideoElement {
    return this.video;
  }

  async loadModels() {
    if (!this.isModelLoaded) {
      const candidates = ['/assets/models', '/models', 'assets/models', 'models', 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights'];
      let loaded = false;
      let lastErr: any = null;
      for (const base of candidates) {
        try {
          // quick probe of manifest file to provide clearer 404 diagnostics
          const probeUrl = `${base.replace(/\/$/, '')}/tiny_face_detector_model-weights_manifest.json`;
          try {
            const r = await fetch(probeUrl, { method: 'HEAD' });
            console.debug('probe', probeUrl, 'status', r.status);
            if (!r.ok) {
              // continue to next candidate
              console.warn('Model probe failed for', probeUrl, 'status', r.status);
              throw new Error(`Probe failed ${r.status}`);
            }
          } catch (probeErr) {
            console.warn('Probe fetch error for', probeUrl, probeErr);
            throw probeErr;
          }

          await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(base),
            faceapi.nets.faceLandmark68Net.loadFromUri(base),
            faceapi.nets.faceExpressionNet.loadFromUri(base)
          ]);
          console.info('Loaded face-api models from', base);
          loaded = true;
          break;
        } catch (err) {
          lastErr = err;
          console.warn('Failed to load face-api models from', base, err);
          continue;
        }
      }
      if (!loaded) {
        console.error('Failed to load face-api models from any candidate paths. Last error:', lastErr);
        throw lastErr;
      }
      this.isModelLoaded = true;
    }
  }

  async startVideo() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      this.video.srcObject = stream;
      this.video.autoplay = true;
      this.video.muted = true;
      (this.video as any).playsInline = true;
      // Play and wait until there's enough data
      try {
        await this.video.play();
      } catch (playErr) {
        // Some browsers block autoplay; onloadeddata fallback
        await new Promise((resolve) => {
          this.video.onloadeddata = () => resolve(null);
        });
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
    }
  }

  async detectFace() {
    // Ensure models are loaded first (no-op if already loaded)
    try {
      await this.loadModels();
    } catch (e) {
      return null;
    }

    // If video not ready, bail early
    if (!this.video || !this.video.srcObject) return null;
    // HTMLMediaElement readyState >= 2 (HAVE_CURRENT_DATA) indicates data available
    if (this.video.readyState < 2) return null;

    try {
      console.debug('detectFace: isModelLoaded=', this.isModelLoaded, 'readyState=', this.video.readyState, 'videoWxH=', this.video.videoWidth, this.video.videoHeight);
      const detection = await faceapi.detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceExpressions();
      if (!detection) {
        console.debug('detectFace: no detection returned');
      } else {
        console.debug('detectFace: detection ok, box=', (detection as any).detection?.box);
      }
      return detection;
    } catch (err) {
      console.error('detectFace failed with error:', err);
      return null;
    }
  }

  /**
   * Compute a normalized head pose from a face detection.
   * Returns { nx, ny, nz, yaw, pitch } where:
   *   nx -1..1 : horizontal face position relative to video center
   *   ny -1..1 : vertical face position relative to video center
   *   nz  0.3..3 : approximate depth from face size (larger face = closer = larger nz)
   *   yaw  : head turn angle (from landmarks)
   *   pitch: head tilt angle (from landmarks)
   */
  getHeadPose(
    detection: FaceDetectionWithLandmarksAndExpressions,
    videoW: number,
    videoH: number
  ): { nx: number; ny: number; nz: number; yaw: number; pitch: number } {
    const box = detection.detection.box;
    const faceCenterX = box.x + box.width / 2;
    const faceCenterY = box.y + box.height / 2;

    // Normalize to -1..1 relative to video center
    const nx = (faceCenterX - videoW / 2) / (videoW / 2);
    const ny = (faceCenterY - videoH / 2) / (videoH / 2);

    // Face size as a fraction of video height, mapped to a depth range
    // A bigger box means the face is closer to the camera -> larger nz
    const faceSizeRatio = box.height / videoH;
    const nz = Math.min(Math.max(faceSizeRatio * 8, 0.3), 3);

    // Compute yaw and pitch from landmarks
    const [pitch, yaw] = this.getRotation(detection.landmarks);

    return { nx, ny, nz, yaw, pitch };
  }
}
