import { useCreateProject } from "@/app/projects/hooks/project";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";

export default function CreateProjectModal({
  visible,
  setVisible,
}: {
  visible: boolean;
  setVisible: (visible: boolean) => void;
}) {
  const { mutateAsync: createProject, isPending } = useCreateProject();
  type FormValues = {
    projectName: string;
    projectDescription: string;
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormValues>({
    defaultValues: {
      projectName: "",
      projectDescription: "",
    },
    mode: "onSubmit",
  });

  const onSave = async (values: FormValues) => {
    try {
      await createProject({
        name: values.projectName,
        description: values.projectDescription,
      });
      setVisible(false);
      reset();
    } catch (err) {
      console.error("Failed to create project:", err);
    }
  };

  return (
    <div>
      <Dialog open={visible} onOpenChange={setVisible}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit(onSave)}>
            <DialogHeader>
              <DialogTitle>Name Project</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="grid gap-3 mt-5">
                <Label htmlFor="projectName">Name</Label>
                <Input
                  id="projectName"
                  placeholder="Project Name"
                  {...register("projectName", {
                    required: "Project Name is required",
                  })}
                />
                {errors.projectName && (
                  <p className="text-sm text-destructive">
                    {errors.projectName.message}
                  </p>
                )}
              </div>
              <div className="grid gap-3">
                <Label htmlFor="projectDescription">Description</Label>
                <Input
                  id="projectDescription"
                  placeholder="project description"
                  {...register("projectDescription")}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                You&apos;re added automatically. Invite teammates by email from the project page.
              </p>
            </div>
            <DialogFooter className="mt-5">
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
