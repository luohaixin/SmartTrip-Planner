import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  Phone,
  Clock,
  Globe,
  Star,
  Ticket,
  Tag,
  Info,
  MapPin,
  ExternalLink,
  RefreshCw,
  Image,
  ChevronRight,
  Heart,
  Plus,
} from "lucide-react";
import type { POIDetail } from "@/services";
import { handleImageError, getAttractionImage } from "@/services/imageService";

const openMap = (lat: number, lng: number, name: string) => {
  const encodedName = encodeURIComponent(name);

  const iosUrl = `maps://maps.apple.com/?q=${encodedName}&ll=${lat},${lng}`;
  const amapAndroidUrl = `amapuri://route?sourceApplication=SmartTrip&dlat=${lat}&dlon=${lng}&dname=${encodedName}&dev=0&t=0`;
  const webUrl = `https://ditu.amap.com/search?query=${encodedName}&location=${lat},${lng}`;

  if (navigator.userAgent.match(/(iPod|iPhone|iPad)/)) {
    window.location.href = iosUrl;
  } else if (navigator.userAgent.match(/Android/)) {
    const amapLink = document.createElement("a");
    amapLink.href = amapAndroidUrl;
    amapLink.target = "_blank";
    document.body.appendChild(amapLink);
    amapLink.click();
    document.body.removeChild(amapLink);

    setTimeout(() => {
      const fallbackLink = document.createElement("a");
      fallbackLink.href = webUrl;
      fallbackLink.target = "_blank";
      document.body.appendChild(fallbackLink);
      fallbackLink.click();
      document.body.removeChild(fallbackLink);
    }, 1000);
  } else {
    window.open(webUrl, "_blank");
  }
};

interface POIDetailDialogProps {
  poi: POIDetail | null;
  loading: boolean;
  onClose: () => void;
  onViewGallery: (images: string[]) => void;
  favorite?: boolean;
  onToggleFavorite?: (poi: POIDetail) => void;
  onAddToItinerary?: (poi: POIDetail) => void;
}

export function POIDetailDialog({
  poi,
  loading,
  onClose,
  onViewGallery,
  favorite = false,
  onToggleFavorite,
  onAddToItinerary,
}: POIDetailDialogProps) {
  const isOpen = !!poi;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Info className="h-5 w-5" />
          {poi?.name && poi.name.trim() !== ""
            ? poi.name
            : poi?.id?.startsWith("mock_")
              ? "景点详情"
              : poi?.id}
        </DialogTitle>
        <DialogClose onClick={onClose} />
      </DialogHeader>
      <DialogContent className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : poi ? (
          <>
            {poi.photos && poi.photos.length > 0 && (
              <div className="relative rounded-lg overflow-hidden bg-muted">
                <img
                  src={poi.photos[0]}
                  alt={poi.name || "景点图片"}
                  className="w-full aspect-video object-cover"
                  onError={(e) => handleImageError(e, getAttractionImage(poi.name, poi.type))}
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-white text-sm flex items-center gap-1">
                      <Image className="h-4 w-4" />
                      {poi.photos.length} 张图片
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewGallery(poi.photos || []);
                      }}
                    >
                      查看全部
                    </Button>
                  </div>
                </div>
                {poi.photos.length > 1 && (
                  <div className="flex gap-2 p-2 absolute top-2 right-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 bg-black/50 border-black/30 text-white hover:bg-black/70"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewGallery(poi.photos || []);
                      }}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                {poi.rating && !isNaN(poi.rating) && (
                  <Badge className="bg-amber-100 text-amber-700 border-amber-200 px-3 py-1">
                    <Star className="h-4 w-4 mr-1 inline" />
                    {poi.rating}
                  </Badge>
                )}
              </div>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">{poi.type}</p>
                <button
                  className="text-sm text-primary hover:underline flex items-center gap-1 mt-1"
                  onClick={() => {
                    if (poi.location && poi.location.lat && poi.location.lng) {
                      openMap(poi.location.lat, poi.location.lng, poi.name || "景点");
                    }
                  }}
                  title="点击在地图中查看位置"
                >
                  <MapPin className="h-3 w-3" />
                  {poi.address || "点击查看地图位置"}
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {poi.tel && (
                <div className="flex items-center gap-3 text-sm">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span>{poi.tel}</span>
                </div>
              )}
              {poi.opening_hours && (
                <div className="flex items-center gap-3 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{poi.opening_hours}</span>
                </div>
              )}
              {typeof poi.website === "string" && poi.website.trim() && (
                <div className="flex items-center gap-3 text-sm">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <a
                    href={poi.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline flex items-center gap-1"
                  >
                    官方网站
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
              {poi.price !== undefined && !isNaN(poi.price) && (
                <div className="flex items-center gap-3 text-sm">
                  <Ticket className="h-4 w-4 text-muted-foreground" />
                  <span className="font-semibold text-primary">
                    {poi.price > 0 ? `¥${poi.price}` : "免费"}
                  </span>
                </div>
              )}
            </div>

            {poi.tags && poi.tags.length > 0 && (
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <div className="flex flex-wrap gap-1">
                  {poi.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-xs px-2 py-1 bg-muted rounded-full text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {poi.description && (
              <div className="pt-2 border-t">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {poi.description}
                </p>
              </div>
            )}
          </>
        ) : null}
      </DialogContent>
      <DialogFooter>
        {poi && onToggleFavorite && (
          <Button
            variant={favorite ? "secondary" : "outline"}
            onClick={() => onToggleFavorite(poi)}
          >
            <Heart className={`mr-2 h-4 w-4 ${favorite ? "fill-current text-red-500" : ""}`} />
            {favorite ? "已收藏" : "收藏"}
          </Button>
        )}
        {poi && onAddToItinerary && (
          <Button onClick={() => onAddToItinerary(poi)}>
            <Plus className="mr-2 h-4 w-4" />
            加入行程
          </Button>
        )}
        <Button variant="outline" onClick={onClose}>
          关闭
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
