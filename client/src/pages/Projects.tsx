import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Video, Calendar, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function Projects() {
  const { data: projects, isLoading } = useQuery<any[]>({
    queryKey: ["/api/projects"],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#106D9A]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F3ED] dark:bg-[#0B0B0B] p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-[#0B0B0B] dark:text-[#F7F3ED]">
            [DEV] All Projects
          </h1>
          <Link href="/">
            <Button variant="outline" size="sm">Back to Home</Button>
          </Link>
        </div>

        <div className="bg-orange-100 dark:bg-orange-900/20 border border-orange-300 dark:border-orange-700 rounded-lg p-3 mb-6">
          <p className="text-sm text-orange-800 dark:text-orange-200">
            This is a development-only page. Remove before production.
          </p>
        </div>

        {projects && projects.length > 0 ? (
          <div className="space-y-4">
            {projects.map((project: any) => (
              <Card key={project.id} className="bg-white dark:bg-[#1a1a1a]">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-[#0B0B0B] dark:text-[#F7F3ED]">
                        {project.recipientFullName}'s {project.occasionType}
                      </h3>
                      <div className="flex items-center gap-3 mt-1 text-sm text-gray-600 dark:text-gray-400">
                        {project.deliveryDeadline && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(project.deliveryDeadline), "MMM d, yyyy")}
                          </span>
                        )}
                        <Badge variant="outline" className="text-xs">
                          {project.status}
                        </Badge>
                      </div>
                    </div>
                    <Link href={`/p/${project.id}`}>
                      <Button size="sm" className="bg-[#106D9A] hover:bg-[#0D5A80] text-white">
                        <Video className="w-4 h-4 mr-1" />
                        Open
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="bg-white dark:bg-[#1a1a1a]">
            <CardContent className="p-8 text-center">
              <p className="text-gray-600 dark:text-gray-400 mb-4">No projects found</p>
              <Link href="/create">
                <Button className="bg-[#106D9A] hover:bg-[#0D5A80] text-white">
                  Create Your First Project
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
