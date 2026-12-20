import React, { useState } from 'react';
import { ArrowUpRight, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react';
import {
  Badge,
  BadgeTone,
  CreateEdgeNodePayload,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  EdgeNodeStatus,
  Panel,
} from '@/shared';

interface EdgeNodesPresenterProps {
  nodes: EdgeNode[];
  selectedNodeId: string;
  busyNodeId: string | null;
  isAdmin: boolean;
  onSelectNode: (nodeId: string) => void;
  onDeployModel: (nodeId: string, modelId: EdgeModelId) => void;
  onCalibrateNode: (nodeId: string) => void;
  onInspectTelemetry: (nodeId: string) => void;
  onCreateNode: (payload: CreateEdgeNodePayload) => void;
  onRefresh: () => void;
}

const STATUS_TONE: Record<EdgeNodeStatus, BadgeTone> = {
  online: 'success',
  warning: 'warning',
  critical: 'danger',
  offline: 'neutral',
};

const MODEL_IDS = Object.keys(EDGE_MODELS) as EdgeModelId[];

export const EdgeNodesPresenter: React.FC<EdgeNodesPresenterProps> = ({
  nodes,
  selectedNodeId,
  busyNodeId,
  isAdmin,
  onSelectNode,
  onDeployModel,
  onCalibrateNode,
  onInspectTelemetry,
  onCreateNode,
  onRefresh,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [hardware, setHardware] = useState('NVIDIA Jetson Orin Nano');
  const [vehicleOrRig, setVehicleOrRig] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [activeModel, setActiveModel] = useState<EdgeModelId>('TinyTCN-INT8');
  const [samplingRateHz, setSamplingRateHz] = useState(30);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !vehicleOrRig.trim() || !subjectName.trim()) return;
    onCreateNode({
      name: name.trim(),
      hardware: hardware.trim(),
      vehicleOrRig: vehicleOrRig.trim(),
      subjectName: subjectName.trim(),
      activeModel,
      samplingRateHz,
    });
    setName('');
    setVehicleOrRig('');
    setSubjectName('');
    setShowForm(false);
  };

  return (
    <div className="stack-lg">
      <div className="section-toolbar reveal-1">
        <div>
          <div className="accent-line" />
          <h1 className="page-heading">Devices</h1>
          <p className="page-subheading">Manage edge hardware, models, and baseline calibration</p>
        </div>
        <div className="row-gap-sm">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
            <RefreshCw size={13} />
            Refresh
          </button>
          {isAdmin ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowForm((v) => !v)}
            >
              <Plus size={13} />
              {showForm ? 'Cancel' : 'Add device'}
            </button>
          ) : (
            <Badge tone="neutral">Read-only (User)</Badge>
          )}
        </div>
      </div>

      <Panel className="reveal-2" title="Active devices">
        {showForm && (
          <form className="inline-form-card" onSubmit={handleCreateSubmit}>
            <h3>Add edge device</h3>
            <div className="form-grid-3">
              <label className="field">
                <span>Device name</span>
                <input
                  type="text"
                  placeholder="e.g. Jetson Cabin Unit #06"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Hardware</span>
                <input
                  type="text"
                  value={hardware}
                  onChange={(e) => setHardware(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Vehicle / Rig</span>
                <input
                  type="text"
                  placeholder="e.g. Night Shuttle #12"
                  value={vehicleOrRig}
                  onChange={(e) => setVehicleOrRig(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Driver / Subject</span>
                <input
                  type="text"
                  placeholder="e.g. E. Suleimenov"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Model</span>
                <select
                  value={activeModel}
                  onChange={(e) => setActiveModel(e.target.value as EdgeModelId)}
                >
                  {MODEL_IDS.map((id) => (
                    <option key={id} value={id}>
                      {id} ({EDGE_MODELS[id].avgLatencyMs} ms)
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Sampling rate</span>
                <select
                  value={samplingRateHz}
                  onChange={(e) => setSamplingRateHz(Number(e.target.value))}
                >
                  <option value={30}>30 Hz</option>
                  <option value={50}>50 Hz</option>
                  <option value={60}>60 Hz</option>
                </select>
              </label>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-sm">
                Save device
              </button>
            </div>
          </form>
        )}

        <div className="node-card-grid">
          {nodes.map((node) => {
            const isSelected = node.id === selectedNodeId;
            const isBusy = busyNodeId === node.id;
            const modelSpec = EDGE_MODELS[node.activeModel];

            return (
              <article
                key={node.id}
                className={`edge-node-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectNode(node.id)}
              >
                <div className="node-card-top">
                  <div>
                    <div className="row-gap-sm">
                      <strong>{node.name}</strong>
                      <Badge tone={STATUS_TONE[node.status]}>{node.status}</Badge>
                    </div>
                    <p className="node-hw">{node.hardware}</p>
                  </div>
                  <span className="mono-dim">{node.id}</span>
                </div>

                <div className="node-meta-rows">
                  <div>
                    <span>Vehicle / Rig</span>
                    <strong>{node.vehicleOrRig}</strong>
                  </div>
                  <div>
                    <span>Driver / Subject</span>
                    <strong>{node.subjectName}</strong>
                  </div>
                </div>

                <div className="node-metrics-strip">
                  <div>
                    <span>Score</span>
                    <strong
                      className={
                        node.currentDrowsinessScore >= 0.68 ? 'text-danger' : 'text-accent'
                      }
                    >
                      {node.currentDrowsinessScore.toFixed(2)}
                    </strong>
                  </div>
                  <div>
                    <span>PERCLOS</span>
                    <strong>{node.meanPerclos}%</strong>
                  </div>
                  <div>
                    <span>Latency</span>
                    <strong>{modelSpec.avgLatencyMs} ms</strong>
                  </div>
                  <div>
                    <span>CPU</span>
                    <strong>{node.cpuLoadPct}%</strong>
                  </div>
                </div>

                <div className="progress-track" title={`CPU Load ${node.cpuLoadPct}%`}>
                  <div
                    className="progress-fill"
                    style={{ width: `${node.cpuLoadPct}%` }}
                  />
                </div>

                <div
                  className="node-model-row"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label className="field">
                    <span>Model</span>
                    <select
                      disabled={!isAdmin || isBusy}
                      value={node.activeModel}
                      onChange={(e) =>
                        onDeployModel(node.id, e.target.value as EdgeModelId)
                      }
                    >
                      {MODEL_IDS.map((id) => (
                        <option key={id} value={id}>
                          {id} · {EDGE_MODELS[id].avgLatencyMs}ms · F1 {EDGE_MODELS[id].f1Score}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div
                  className="node-card-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={!isAdmin || isBusy}
                    className="btn btn-ghost btn-sm"
                    onClick={() => onCalibrateNode(node.id)}
                  >
                    <SlidersHorizontal size={13} />
                    {isBusy ? 'Updating...' : 'Calibrate'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onInspectTelemetry(node.id)}
                  >
                    Open telemetry
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </Panel>
    </div>
  );
};
