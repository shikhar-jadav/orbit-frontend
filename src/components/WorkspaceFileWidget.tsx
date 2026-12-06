import { ArtifactCard } from './ArtifactCard'
import type { CanvasItem } from './UniversalCanvas'
import './WorkspaceFileWidget.css'

export interface WorkspaceFileData {
  status: 'creating' | 'written' | 'edited' | 'created' | 'updated' | 'error'
  file_path: string
  lines?: number
  size_bytes?: number
  extension?: string
  artifact_type?: string | null
  mime_type?: string
  occurrences_replaced?: number
  message?: string
  error?: string
  content_preview?: string
}

interface WorkspaceFileWidgetProps {
  data: WorkspaceFileData
  onOpenCanvas?: (item: CanvasItem) => void
}

export function WorkspaceFileWidget({ data, onOpenCanvas }: WorkspaceFileWidgetProps) {
  const isCreating = data.status === 'creating'
  return (
    <div className={`workspace-file-widget ${isCreating ? 'workspace-file-widget-creating' : ''}`}>
      <ArtifactCard
        filePath={data.file_path}
        lines={data.lines}
        sizeBytes={data.size_bytes}
        onClick={!isCreating && onOpenCanvas
          ? () => onOpenCanvas({
              type: 'file',
              filePath: data.file_path,
              sizeBytes: data.size_bytes,
              artifactType: data.artifact_type || undefined,
              mimeType: data.mime_type,
            })
          : undefined}
      />
      {isCreating && (
        <>
          <div className="workspace-file-progress-status">
            <span className="workspace-file-progress-spinner" aria-hidden="true" />
            <span>{data.content_preview ? 'Writing file…' : 'Preparing file…'}</span>
            <span className="workspace-file-progress-live">LIVE</span>
          </div>
          {data.content_preview && (
            <pre className="workspace-file-live-preview">{data.content_preview}</pre>
          )}
        </>
      )}
    </div>
  )
}
