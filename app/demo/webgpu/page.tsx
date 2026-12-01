import { GpuTrial } from '@/components/lab/GpuTrial';
import '../pho-ban/demo.css';
import './webgpu.css';

export const metadata = { title: 'Thử WebGPU · Tiên Kiếm', robots: { index: false, follow: false } };
// The same made-up Phó Bản fight drawn by WebGL or by WebGPU, with the numbers of each. Holds no data and asks the server for nothing.
export default function GpuTrialPage() { return <GpuTrial />; }
