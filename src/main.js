import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ==========================================
// 1. SETUP CORE SCENE, CAMERA, & RENDERER
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a1a); // Dark gray background

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(3, 4, 5); // Position camera looking down at the robot

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// ==========================================
// 2. INITIALIZE MOUSE CONTROLS (Must be after renderer!)
// ==========================================
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; 
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.05; // Keeps camera above the floor grid

// Now we point the camera and tell controls where to look
camera.lookAt(0, 1, 0);
controls.target.set(0, 1, 0);

// ==========================================
// 3. ADD ENVIRONMENT LIGHTING & GRID FLOOR
// ==========================================
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 10, 7);
scene.add(directionalLight);

const gridHelper = new THREE.GridHelper(10, 10, 0x444444, 0x222222);
scene.add(gridHelper);

// ==========================================
// 4. ROBOT MODEL ASSEMBLY
// ==========================================
const metalMaterial = new THREE.MeshStandardMaterial({ color: 0xddaa00, roughness: 0.4 }); // Yellow body
const jointMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6 }); // Dark joints

// Robot Base
const baseGeometry = new THREE.CylinderGeometry(0.6, 0.6, 0.3, 32);
const robotBase = new THREE.Mesh(baseGeometry, jointMaterial);
robotBase.position.y = 0.15; // Raised to sit on top of grid floor
scene.add(robotBase);

// Shoulder Pivot (The rotation anchor point)
const shoulderPivot = new THREE.Group();
shoulderPivot.position.y = 0.15; // Sits on top surface of base
robotBase.add(shoulderPivot); // Nested inside base

// Shoulder Joint Visual
const jointGeometry = new THREE.SphereGeometry(0.25, 32, 32);
const shoulderVisual = new THREE.Mesh(jointGeometry, jointMaterial);
shoulderPivot.add(shoulderVisual);

// Main Arm Link
const armGeometry = new THREE.BoxGeometry(0.2, 1.5, 0.2);
const armMesh = new THREE.Mesh(armGeometry, metalMaterial);
armMesh.position.y = 0.75; // Pivot from bottom tip instead of center
shoulderPivot.add(armMesh);

// ==========================================
// NEW: ELBOW JOINT & FOREARM ASSEMBLY
// ==========================================

// Elbow Pivot (The rotation anchor point for the forearm)
// It needs to be placed at the very top tip of the upper arm (Y = 1.5)
const elbowPivot = new THREE.Group();
elbowPivot.position.y = 1.5; 
shoulderPivot.add(elbowPivot); // Nest it inside the shoulder pivot group

// Elbow Joint Visual (A smaller dark grey sphere)
const elbowVisual = new THREE.Mesh(jointGeometry, jointMaterial);
elbowVisual.scale.set(0.7, 0.7, 0.7); // Scale down slightly
elbowPivot.add(elbowVisual);

// Forearm Link (A slightly thinner blue mechanical mesh)
const forearmMaterial = new THREE.MeshStandardMaterial({ color: 0x0077ff, roughness: 0.4 }); // Electric blue
const forearmGeometry = new THREE.BoxGeometry(0.15, 1.2, 0.15); // Thinner and slightly shorter
const forearmMesh = new THREE.Mesh(forearmGeometry, forearmMaterial);
forearmMesh.position.y = 0.6; // Offset upward by half its height to pivot cleanly from its bottom base
elbowPivot.add(forearmMesh);

// ==========================================
// NEW: WRIST & TWO-FINGER GRIPPER ASSEMBLY
// ==========================================

// Wrist Pivot (Stays at the very top tip of the forearm link Y = 1.2)
const wristPivot = new THREE.Group();
wristPivot.position.y = 1.2;
elbowPivot.add(wristPivot); // Nested inside the elbow pivot

// Wrist Visual (A small dark plate holding the fingers)
const wristGeometry = new THREE.BoxGeometry(0.3, 0.05, 0.2);
const wristMesh = new THREE.Mesh(wristGeometry, jointMaterial);
wristPivot.add(wristMesh);

// Finger Material (Distinct color for the end-effector)
const gripperMaterial = new THREE.MeshStandardMaterial({ color: 0xff4444, roughness: 0.3 }); // Red fingers
const fingerGeometry = new THREE.BoxGeometry(0.04, 0.2, 0.1);

// Left Finger Group (Allows us to slide it left/right)
const leftFingerGroup = new THREE.Group();
leftFingerGroup.position.set(-0.08, 0.1, 0); // Positioned on the left side of the wrist
wristPivot.add(leftFingerGroup);

const leftFingerMesh = new THREE.Mesh(fingerGeometry, gripperMaterial);
leftFingerGroup.add(leftFingerMesh);

// Right Finger Group (Allows us to slide it left/right symmetrically)
const rightFingerGroup = new THREE.Group();
rightFingerGroup.position.set(0.08, 0.1, 0); // Positioned on the right side of the wrist
wristPivot.add(rightFingerGroup);

const rightFingerMesh = new THREE.Mesh(fingerGeometry, gripperMaterial);
rightFingerGroup.add(rightFingerMesh);

// ==========================================
// 5. KEYBOARD INPUT EVENT LISTENERS
// ==========================================
const keysPressed = {};
// 0 = Fully Closed, 1 = Fully Open
let gripperState = 0.5;
window.addEventListener('keydown', (e) => { keysPressed[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', (e) => { keysPressed[e.key.toLowerCase()] = false; });

// ==========================================
// 6. MAIN ENGINE ANIMATION LOOP
// ==========================================
function animate() {
  
  // Convert Three.js radians into readable mathematical degrees
  const baseDeg = Math.round(robotBase.rotation.y * (180 / Math.PI)) % 360;
  const shoulderDeg = Math.round(shoulderPivot.rotation.z * (180 / Math.PI)) % 360;
  const elbowDeg = Math.round(elbowPivot.rotation.z * (180 / Math.PI)) % 360;

  // Push the data to the HTML floating dashboard UI
  document.getElementById('gripper-val').innerText = `${Math.round(gripperState * 100)}%`;
  document.getElementById('base-val').innerText = `${baseDeg}°`;
  document.getElementById('shoulder-val').innerText = `${shoulderDeg}°`;
  document.getElementById('elbow-val').innerText = `${elbowDeg}°`;
  requestAnimationFrame(animate);

  // Smooth out mouse camera interactions
  controls.update();

  // Handle keyboard inputs for the Gripper (R to Open, F to Close)
  if (keysPressed['r']) gripperState = Math.min(1.0, gripperState + 0.02); // Open fingers
  if (keysPressed['f']) gripperState = Math.max(0.0, gripperState - 0.02); // Close fingers

  // Calculate sliding distance based on state (mapping state to physical X positions)
  // Left finger slides between X = -0.03 (closed) and X = -0.12 (open)
  leftFingerGroup.position.x = -0.03 - (gripperState * 0.09);
  // Right finger slides perfectly opposite between X = 0.03 and X = 0.12
  rightFingerGroup.position.x = 0.03 + (gripperState * 0.09);

  // Handle keyboard inputs for the robot arm joints
  // Handle keyboard inputs for the new elbow joint
  if (keysPressed['q']) elbowPivot.rotation.z += 0.04;     // Bend elbow Forward
  if (keysPressed['e']) elbowPivot.rotation.z -= 0.04;     // Bend elbow Backward
  if (keysPressed['a']) robotBase.rotation.y += 0.03;      // Rotate base Left
  if (keysPressed['d']) robotBase.rotation.y -= 0.03;      // Rotate base Right
  if (keysPressed['w']) shoulderPivot.rotation.z += 0.03;  // Lean shoulder Forward
  if (keysPressed['s']) shoulderPivot.rotation.z -= 0.03;  // Lean shoulder Backward

  renderer.render(scene, camera);
}

// Keep the viewport sharp if user scales browser window
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Fire up the animation cycle
animate();