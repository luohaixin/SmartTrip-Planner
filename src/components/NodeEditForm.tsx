import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { X, Save, MapPin, TicketCheck } from "lucide-react";
import { NODE_TYPE_OPTIONS } from "@/lib/nodeTypeMaps";
import type { ItineraryNode } from "@/types/database";

interface NodeEditFormProps {
  node: ItineraryNode;
  dayId: number;
  nodeIndex: number;
  onSave: (dayId: number, nodeIndex: number, node: ItineraryNode) => void;
  onCancel: () => void;
  onOpenLocationPicker: () => void;
}

export function NodeEditForm({ node, dayId, nodeIndex, onSave, onCancel, onOpenLocationPicker }: NodeEditFormProps) {
  const [editData, setEditData] = useState<ItineraryNode>({ ...node });
  const id = `${dayId}-${nodeIndex}`;

  useEffect(() => {
    setEditData({ ...node });
  }, [node]);

  return (
    <div className="p-4 rounded-lg border bg-muted/30">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor={`node-name-${id}`}>名称</Label>
            <Input
              id={`node-name-${id}`}
              value={editData.name}
              onChange={(e) => setEditData({ ...editData, name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor={`node-type-${id}`}>类型</Label>
            <select
              id={`node-type-${id}`}
              value={editData.type}
              onChange={(e) => setEditData({ ...editData, type: e.target.value as ItineraryNode["type"] })}
              className="flex h-9 w-full appearance-none rounded-md border border-input bg-transparent px-3 py-1 pr-8 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {NODE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <Label htmlFor={`node-location-${id}`}>地址</Label>
          <div className="flex gap-2">
            <Input
              id={`node-location-${id}`}
              value={editData.location ? `(${editData.location.lat}, ${editData.location.lng})` : ""}
              placeholder="点击右侧按钮选择地址"
              disabled
              className="flex-1"
            />
            <Button variant="outline" size="sm" onClick={onOpenLocationPicker}>
              <MapPin className="h-4 w-4 mr-1" />
              选择
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <Label htmlFor={`node-start-${id}`}>开始时间</Label>
            <Input
              id={`node-start-${id}`}
              type="time"
              value={editData.start_time}
              onChange={(e) => setEditData({ ...editData, start_time: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor={`node-end-${id}`}>结束时间</Label>
            <Input
              id={`node-end-${id}`}
              type="time"
              value={editData.end_time}
              onChange={(e) => setEditData({ ...editData, end_time: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor={`node-budget-${id}`}>预算</Label>
            <Input
              id={`node-budget-${id}`}
              type="number"
              value={editData.budget}
              onChange={(e) => setEditData({ ...editData, budget: parseFloat(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div>
          <Label htmlFor={`node-notes-${id}`}>备注</Label>
          <Textarea
            id={`node-notes-${id}`}
            value={editData.notes || ""}
            onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
            className="resize-none"
            rows={2}
          />
        </div>
        <div className="rounded-lg border bg-background/70 p-3">
          <div className="mb-3 flex items-center gap-2 font-medium">
            <TicketCheck className="h-4 w-4 text-primary" />
            门票 / 预订信息
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`node-reservation-order-${id}`}>订单号</Label>
              <Input
                id={`node-reservation-order-${id}`}
                value={editData.reservation?.order_no || ""}
                placeholder="例如：OTA20260630001"
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    reservation: {
                      ...editData.reservation,
                      order_no: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div>
              <Label htmlFor={`node-reservation-time-${id}`}>预约时间</Label>
              <Input
                id={`node-reservation-time-${id}`}
                type="datetime-local"
                value={editData.reservation?.reserved_at || ""}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    reservation: {
                      ...editData.reservation,
                      reserved_at: e.target.value,
                    },
                  })
                }
              />
            </div>
          </div>
          <div className="mt-3">
            <Label htmlFor={`node-reservation-image-${id}`}>二维码 / 凭证图片链接</Label>
            <Input
              id={`node-reservation-image-${id}`}
              value={editData.reservation?.qr_image || ""}
              placeholder="可填写本地图片路径或在线图片链接"
              onChange={(e) =>
                setEditData({
                  ...editData,
                  reservation: {
                    ...editData.reservation,
                    qr_image: e.target.value,
                  },
                })
              }
            />
          </div>
          <div className="mt-3">
            <Label htmlFor={`node-reservation-notes-${id}`}>预订备注</Label>
            <Textarea
              id={`node-reservation-notes-${id}`}
              value={editData.reservation?.notes || ""}
              placeholder="例如：需提前 30 分钟入园，凭身份证取票"
              onChange={(e) =>
                setEditData({
                  ...editData,
                  reservation: {
                    ...editData.reservation,
                    notes: e.target.value,
                  },
                })
              }
              className="resize-none"
              rows={2}
            />
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={onCancel}>
            <X className="h-3 w-3 mr-1" />
            取消
          </Button>
          <Button size="sm" onClick={() => onSave(dayId, nodeIndex, editData)}>
            <Save className="h-3 w-3 mr-1" />
            保存
          </Button>
        </div>
      </div>
    </div>
  );
}
