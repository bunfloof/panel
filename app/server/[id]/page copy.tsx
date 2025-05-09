'use client'
import { use } from 'react';

// Correctly type params as a Promise containing the params object
export default function ServerPage({ params }: { params: Promise<{ id: string }> }) {
  // Unwrap the params Promise using React.use()
  const unwrappedParams = use(params);
  
  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Server {unwrappedParams.id}</h1>
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Server Overview</h2>
        <p className="mb-2">
          <strong>Server ID:</strong> {unwrappedParams.id}
        </p>
        <p className="mb-2">
          <strong>Status:</strong>{" "}
          <span className="text-green-500">Online</span>
        </p>
        <p className="mb-2">
          <strong>IP Address:</strong> 192.168.1.{unwrappedParams.id}
        </p>
        <p className="mb-2">
          <strong>CPU Usage:</strong> 23%
        </p>
        <p className="mb-2">
          <strong>Memory Usage:</strong> 1.2 GB / 4 GB
        </p>
        <p className="mb-2">
          <strong>Disk Usage:</strong> 45.3 GB / 100 GB
        </p>
      </div>
    </div>
  );
}