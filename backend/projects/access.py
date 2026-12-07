"""Who can see what.

A project is visible to its owner and its members. A board is visible to its
owner and to members of any project linked to it, so adding someone to a
project also shares that project's board. A canvas is visible to its owner and
to anyone who can see its project.

Admins (`is_staff`) can also read everything, but only change what they own or
are a member of. The `*_for(request)` functions apply that, so views should use
them; the `accessible_*` functions answer "may this user change it?".

Membership checks use subqueries rather than joins so they never duplicate
rows, which would inflate the Count() annotations the list views use.
"""

from django.db.models import Q
from rest_framework.permissions import SAFE_METHODS

from .models import Project


def member_project_ids(user):
    return Project.members.through.objects.filter(user=user).values("project_id")


def accessible_projects(user):
    return Project.objects.filter(Q(user=user) | Q(pk__in=member_project_ids(user)))


def accessible_boards(user):
    from kanban.models import Board

    shared_board_ids = Project.objects.filter(
        pk__in=member_project_ids(user), board__isnull=False
    ).values("board_id")
    return Board.objects.filter(Q(user=user) | Q(pk__in=shared_board_ids))


def accessible_canvases(user):
    from canvases.models import Canvas

    return Canvas.objects.filter(
        Q(user=user) | Q(project__in=accessible_projects(user).values("pk"))
    )


def reads_everything(request, listing=False):
    """Whether this is an admin reading other people's work.

    Main lists stay personal (pickers use them too) unless `?scope=all` is given.
    """
    if not request.user.is_staff or request.method not in SAFE_METHODS:
        return False
    return not listing or request.query_params.get("scope") == "all"


def projects_for(request, listing=False):
    if reads_everything(request, listing):
        return Project.objects.all()
    return accessible_projects(request.user)


def boards_for(request, listing=False):
    from kanban.models import Board

    if reads_everything(request, listing):
        return Board.objects.all()
    return accessible_boards(request.user)


def canvases_for(request, listing=False):
    from canvases.models import Canvas

    if reads_everything(request, listing):
        return Canvas.objects.all()
    return accessible_canvases(request.user)


def docs_for(request, listing=False):
    from docs.models import Doc

    if reads_everything(request, listing):
        return Doc.objects.all()
    return Doc.objects.filter(user=request.user)


def project_users(project):
    """The project's owner plus its members."""
    from django.contrib.auth import get_user_model

    User = get_user_model()
    member_ids = Project.members.through.objects.filter(project=project).values("user_id")
    return User.objects.filter(Q(pk=project.user_id) | Q(pk__in=member_ids)).order_by("email")


def board_users(board):
    """Everyone who can see the board: its owner plus linked projects' members."""
    from django.contrib.auth import get_user_model

    User = get_user_model()
    member_ids = Project.members.through.objects.filter(project__board=board).values("user_id")
    return User.objects.filter(Q(pk=board.user_id) | Q(pk__in=member_ids)).order_by("email")
